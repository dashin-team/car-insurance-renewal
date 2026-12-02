import assert from "node:assert/strict";
import test from "node:test";
import {
  addYearsIso,
  applyLineRenewal,
  carTypeSelectOptions,
  dateGap,
  dayPhrase,
  defaultCtRenewYears,
  excelSerialToIso,
  homeCarEntries,
  isCarSampleRow,
  isFullyRenewed,
  isMotorcycleType,
  lineIsRenewed,
  mapCarType,
  mapImportRecords,
  parseImportDate,
  renewalStatus,
  resolvedCarType,
  undoLineRenewal,
  visibleCars,
  withinWindow,
  type CarRow,
} from "@/lib/car-renewals";
import { containsIdentityNumber, mergeByPlate, parseFubonText, parseSpreadsheetRecords, tightenOcrText } from "@/lib/car-intake";
import { recordsFromWorkbook, templateWorkbook } from "@/lib/car-excel";

const blank = (patch: Partial<CarRow>): CarRow => ({
  name: "王小明",
  plate: "ABC-1234",
  car_type: "03 自用小客車",
  ct_date: null,
  vo_date: null,
  note: null,
  ct_renewed_at: null,
  ct_prev_date: null,
  vo_renewed_at: null,
  vo_prev_date: null,
  ...patch,
});

test("status, day phrase, and renewed mean more than 90 days", () => {
  assert.equal(renewalStatus(-1).label, "⚫已過期");
  assert.equal(renewalStatus(7).label, "🚨緊急");
  assert.equal(renewalStatus(30).label, "🔴優先處理");
  assert.equal(renewalStatus(60).label, "🟠提前聯絡");
  assert.equal(renewalStatus(90).label, "🟡預備");
  assert.equal(renewalStatus(91).label, "⚪尚未提醒");
  assert.equal(dayPhrase(-3), "已過期 3 天");
  assert.equal(dayPhrase(4), "剩 4 天");
  assert.equal(lineIsRenewed("2026-01-01T00:00:00.000Z", "2026-04-01", "2026-01-01"), false);
  assert.equal(lineIsRenewed("2026-01-01T00:00:00.000Z", "2026-06-01", "2026-01-01"), true);
  assert.equal(lineIsRenewed(null, "2026-06-01", "2026-01-01"), false);
});

test("compulsory renewal is 2 years for motorcycles and 1 year otherwise; voluntary is 1 year", () => {
  assert.equal(isMotorcycleType("01 普通重型機車"), true);
  assert.equal(isMotorcycleType("轎車"), false);
  assert.equal(defaultCtRenewYears("35 微型電動二輪車"), 2);
  assert.equal(defaultCtRenewYears("03 自用小客車"), 1);
  const today = "2026-12-01";
  const row = blank({ ct_date: "2026-12-05", vo_date: "2026-12-05", car_type: "01 普通重型機車" });
  const renewed = applyLineRenewal(row, "ct", 2, new Date("2026-12-01T00:00:00.000Z"));
  assert.ok(!("error" in renewed));
  if ("error" in renewed) return;
  assert.equal(renewed.ct_date, "2028-12-05");
  assert.equal(renewed.ct_prev_date, "2026-12-05");
  assert.equal(isFullyRenewed(renewed, today), false);
  const undone = undoLineRenewal(renewed, "ct");
  assert.ok(!("error" in undone));
  if ("error" in undone) return;
  assert.equal(undone.ct_date, "2026-12-05");
  assert.equal(undone.ct_renewed_at, null);
  const voluntary = applyLineRenewal(row, "vo", 2);
  assert.deepEqual(voluntary, { error: "任意險一次續保 1 年" });
  const one = applyLineRenewal(row, "vo", 1, new Date("2026-12-01T00:00:00.000Z"));
  assert.ok(!("error" in one));
  if ("error" in one) return;
  assert.equal(one.vo_date, "2027-12-05");
  assert.equal(isFullyRenewed({ ...one, ct_date: "2027-06-01", ct_renewed_at: one.vo_renewed_at }, today), true);
});

test("leap day renewal clamps and windows exclude expired rows", () => {
  assert.equal(addYearsIso("2024-02-29", 1), "2025-02-28");
  const today = "2026-12-01";
  const expired = blank({ ct_date: "2026-11-01" });
  const soon = blank({ name: "林", plate: "ZZ-1", ct_date: "2026-12-04" });
  const later = blank({ name: "陳", plate: "ZZ-2", ct_date: "2027-06-01", ct_renewed_at: "2026-01-01T00:00:00.000Z" });
  assert.equal(withinWindow(expired, today, 60), false);
  assert.equal(withinWindow(soon, today, 7), true);
  const ordered = visibleCars([later, expired, soon], today, "", "");
  assert.deepEqual(ordered.map((row) => row.plate), ["ABC-1234", "ZZ-1", "ZZ-2"]);
  assert.equal(dateGap("2026-12-01", "2027-01-15"), 45);
});

test("car type aliases and import dates accept ROC, CE, and Excel serials", () => {
  assert.equal(mapCarType("轎車"), "03 自用小客車");
  assert.equal(mapCarType("自小貨"), "04 自用小貨車");
  assert.equal(resolvedCarType("特種車"), "特種車");
  assert.equal(carTypeSelectOptions("特種車").at(-1)?.value, "特種車");
  assert.equal(parseImportDate("116/03/01"), "2027-03-01");
  assert.equal(parseImportDate("2027-03-01"), "2027-03-01");
  const serial = Math.round((Date.UTC(2027, 2, 1) - Date.UTC(1899, 11, 30)) / 86400000);
  assert.equal(excelSerialToIso(serial), "2027-03-01");
  assert.equal(parseImportDate(serial), "2027-03-01");
});

test("template samples are skipped and the guide sheet is ignored", () => {
  const book = templateWorkbook();
  assert.deepEqual(book.SheetNames, ["車險客戶", "填寫說明"]);
  const records = recordsFromWorkbook(book);
  const parsed = parseSpreadsheetRecords(records);
  assert.equal(parsed.rows.length, 0);
  assert.equal(parsed.samples, 3);
  assert.equal(isCarSampleRow({ name: "陳範例", note: "" }), true);
  const real = mapImportRecords([
    ...records,
    { 姓名: "真實客戶", 車牌: "JKL-2222", 車種: "03", 強制險到期日: "116/04/01", 任意險到期日: "", 備註: "" },
  ]);
  assert.equal(real.rows.length, 1);
  assert.equal(real.rows[0]?.name, "真實客戶");
  assert.equal(real.rows[0]?.car_type, "03 自用小客車");
  assert.equal(real.rows[0]?.ct_date, "2027-04-01");
  assert.equal(real.rows[0]?.vo_date, null);
});

test("Fubon text merges compulsory and voluntary by plate and drops the identity number", () => {
  const text = [
    "A123456789 114/03/01 機車強制險 ABC-1234 王小明 114/03/01~116/03/01",
    "114/03/01 機車任意險 ABC1234 王小明 114/03/01~115/03/01",
  ].join("\n");
  const rows = parseFubonText(text);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.plate, "ABC-1234");
  assert.equal(rows[0]?.name, "王小明");
  assert.equal(rows[0]?.ct_date, "2027-03-01");
  assert.equal(rows[0]?.vo_date, "2026-03-01");
  assert.equal(JSON.stringify(rows).includes("A123456789"), false);
  assert.equal(containsIdentityNumber("A123456789"), true);
  const ocr = parseFubonText(tightenOcrText("114/03/01 汽車 強制 險 ABC-1234 王 小 明 114/03/01~116/03/01"));
  assert.equal(ocr[0]?.plate, "ABC-1234");
  assert.equal(ocr[0]?.name, "王小明");
  assert.equal(ocr[0]?.ct_date, "2027-03-01");
  assert.equal(mergeByPlate(rows)[0]?.plate, "ABC-1234");
});

test("home list keeps a legacy single expiry inside two months without calling it compulsory", () => {
  const today = "2026-12-01";
  const entries = homeCarEntries(
    [
      blank({ ct_date: "2026-11-01" }),
      blank({ name: "舊客戶", plate: "OLD-1", ct_date: null, policy_end: "2026-12-20" }),
      blank({ name: "遠", plate: "FAR-1", ct_date: "2027-08-01" }),
    ],
    today,
  );
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.row.plate, "OLD-1");
  assert.equal(entries[0]?.lines.length, 0);
  assert.equal(entries[0]?.legacy?.iso, "2026-12-20");
});
