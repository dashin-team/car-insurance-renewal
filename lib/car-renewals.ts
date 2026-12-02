export const CAR_ALIASES = {
  name: ["姓名", "客戶姓名"],
  plate: ["車牌", "車牌號碼"],
  cartype: ["車種"],
  ctdate: ["強制險到期日", "強制險"],
  vodate: ["任意險到期日", "任意險"],
  note: ["備註", "備考", "附註"],
} as const;

export const CAR_TEMPLATE_HEADERS = ["姓名", "車牌", "車種", "強制險到期日", "任意險到期日", "備註"];
export const CAR_TEMPLATE_SHEET = "車險客戶";
export const GUIDE_SHEET_NAME = "填寫說明";
export const CAR_SAMPLE_NOTE = "範例，請刪除";
export const CAR_SAMPLE_NAMES = ["陳範例", "林示範"];

export const CAR_TYPES = [
  "01 普通重型機車",
  "02 普通輕型機車",
  "03 自用小客車",
  "04 自用小貨車",
  "22 客貨兩用車",
  "32 大型重型機車",
  "34 小型輕型機車",
  "35 微型電動二輪車",
] as const;

const MOTORCYCLE_CODES = ["01", "02", "32", "34", "35"];

const CAR_TYPE_ALIASES: Record<string, string> = {
  "01": "01 普通重型機車",
  普通重型機車: "01 普通重型機車",
  普重: "01 普通重型機車",
  "02": "02 普通輕型機車",
  普通輕型機車: "02 普通輕型機車",
  普輕: "02 普通輕型機車",
  "03": "03 自用小客車",
  自用小客車: "03 自用小客車",
  自小客車: "03 自用小客車",
  自小客: "03 自用小客車",
  小客車: "03 自用小客車",
  轎車: "03 自用小客車",
  "04": "04 自用小貨車",
  自用小貨車: "04 自用小貨車",
  自小貨車: "04 自用小貨車",
  自小貨: "04 自用小貨車",
  小貨車: "04 自用小貨車",
  貨車: "04 自用小貨車",
  "22": "22 客貨兩用車",
  客貨兩用車: "22 客貨兩用車",
  客貨兩用: "22 客貨兩用車",
  "32": "32 大型重型機車",
  大型重型機車: "32 大型重型機車",
  大重: "32 大型重型機車",
  "34": "34 小型輕型機車",
  小型輕型機車: "34 小型輕型機車",
  小輕: "34 小型輕型機車",
  "35": "35 微型電動二輪車",
  微型電動二輪車: "35 微型電動二輪車",
};

export type CarKind = "ct" | "vo";

export type CarFields = {
  name: string;
  plate: string;
  car_type: string | null;
  ct_date: string | null;
  vo_date: string | null;
  note: string | null;
};

export type RenewalFields = {
  ct_renewed_at: string | null;
  ct_prev_date: string | null;
  vo_renewed_at: string | null;
  vo_prev_date: string | null;
};

export type CarRow = CarFields & RenewalFields & {
  id?: number;
  policy_end?: string | null;
};

export type CarClient = {
  id: number;
  name: string;
  plate: string;
  carType: string;
  ctDate: string | null;
  voDate: string | null;
  note: string;
  ctRenewedAt: string | null;
  ctPrevDate: string | null;
  voRenewedAt: string | null;
  voPrevDate: string | null;
  legacyPolicyEnd: string | null;
};

export function clientToRow(client: CarClient): CarRow {
  return {
    id: client.id,
    name: client.name,
    plate: client.plate,
    car_type: client.carType || null,
    ct_date: client.ctDate,
    vo_date: client.voDate,
    note: client.note || null,
    ct_renewed_at: client.ctRenewedAt,
    ct_prev_date: client.ctPrevDate,
    vo_renewed_at: client.voRenewedAt,
    vo_prev_date: client.voPrevDate,
    policy_end: client.legacyPolicyEnd,
  };
}

export type PolicyLine = {
  kind: CarKind;
  label: string;
  iso: string;
  renewedAt: string | null;
  days: number | null;
  renewed: boolean;
};

export type CarError = { error: string };

export function isCarError(value: object): value is CarError {
  return "error" in value && typeof value.error === "string";
}

export function mapCarType(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if ((CAR_TYPES as readonly string[]).includes(raw)) return raw;
  const compact = raw.replace(/[\s\u3000]/g, "");
  if (CAR_TYPE_ALIASES[raw]) return CAR_TYPE_ALIASES[raw];
  if (CAR_TYPE_ALIASES[compact]) return CAR_TYPE_ALIASES[compact];
  const coded = raw.match(/^(\d{1,2})(?:\s+|\.|．|、|-|—|–)?(.*)$/);
  if (coded) {
    const code = coded[1].padStart(2, "0");
    const found = CAR_TYPES.find((item) => item.startsWith(`${code} `));
    if (found) return found;
  }
  return "";
}

export function resolvedCarType(value: unknown): string {
  const raw = String(value ?? "").trim();
  return mapCarType(raw) || raw;
}

export function carTypeSelectOptions(current: unknown): { value: string; label: string }[] {
  const raw = String(current || "").trim();
  const selected = resolvedCarType(raw);
  const options = [{ value: "", label: "請選擇" }, ...CAR_TYPES.map((item) => ({ value: item, label: item }))];
  if (selected && !options.some((item) => item.value === selected)) {
    options.push({ value: selected, label: selected });
  }
  return options;
}

export function isMotorcycleType(carType: unknown): boolean {
  const raw = String(carType || "").trim();
  const resolved = resolvedCarType(raw);
  const code = (resolved.match(/^(\d{2})\s/) || [])[1];
  if (code && MOTORCYCLE_CODES.includes(code)) return true;
  return /機車|電動二輪/.test(raw);
}

export const CAR_TEMPLATE_SAMPLES = [
  ["王小明", "ABC-1234", "03 自用小客車", "116/03/01", "2027/03/01", CAR_SAMPLE_NOTE],
  ["陳範例", "DEF-5678", "01 普通重型機車", "115/12/15", "", CAR_SAMPLE_NOTE],
  ["林示範", "GHI-9012", "04 自用小貨車", "2027/06/30", "2027/06/30", CAR_SAMPLE_NOTE],
];

export const CAR_TEMPLATE_GUIDE = [
  ["欄位", "是否必填", "說明"],
  ["姓名", "必填", "客戶姓名"],
  ["車牌", "必填", "車牌號碼，例如 ABC-1234"],
  ["車種", "選填", "請填下列之一，可只填代碼：01 普通重型機車、02 普通輕型機車、03 自用小客車、04 自用小貨車、22 客貨兩用車、32 大型重型機車、34 小型輕型機車、35 微型電動二輪車。舊名稱如自小客車、轎車會對到對應代碼；對不到就保留原字。"],
  ["強制險到期日", "擇一必填", "與任意險到期日至少填一個。可填民國（116/03/01）或西元（2027/03/01）"],
  ["任意險到期日", "擇一必填", "同上。沒有投保可留空"],
  ["備註", "選填", "自由註記。範例列請保留「範例，請刪除」，匯入時會自動略過"],
  ["", "", ""],
  ["注意事項", "", ""],
  ["1", "", "身分證字號不需要填，也不會儲存。請不要把身分證字號放進檔案。"],
  ["2", "", "請在第一個工作表「車險客戶」填資料；本「填寫說明」工作表匯入時會被忽略。"],
  ["3", "", "範例列（備註含「範例」，或姓名正好是陳範例、林示範）匯入時會自動略過。請刪除範例後再填真實資料。"],
  ["4", "", "同一車牌若已存在，匯入後會更新原資料，不會再新增一筆。"],
];

export function pickDataSheet(sheetNames: string[], preferred = CAR_TEMPLATE_SHEET): string {
  const names = Array.isArray(sheetNames) ? sheetNames : [];
  if (preferred && names.includes(preferred)) return preferred;
  return names.find((name) => name !== GUIDE_SHEET_NAME) || names[0] || "";
}

export function isCarSampleRow(row: {
  note?: unknown;
  notes?: unknown;
  name?: unknown;
  備註?: unknown;
  姓名?: unknown;
  客戶姓名?: unknown;
} | null | undefined): boolean {
  const note = String(row?.note ?? row?.notes ?? row?.備註 ?? "");
  const name = String(row?.name ?? row?.姓名 ?? row?.客戶姓名 ?? "").trim();
  return note.includes("範例") || (CAR_SAMPLE_NAMES as readonly string[]).includes(name);
}

export function compactHeader(value: unknown): string {
  return String(value ?? "").replace(/[\s\u3000]/g, "");
}

export function daysUntil(iso: unknown, today: unknown): number | null {
  const left = parseIso(iso);
  const right = parseIso(today);
  if (left == null || right == null) return null;
  return Math.round((left - right) / 86400000);
}

export function lineIsRenewed(renewedAt: unknown, iso: unknown, today: string): boolean {
  if (!renewedAt) return false;
  const days = daysUntil(iso, today);
  return days != null && days > 90;
}

export function policyLines(row: Partial<CarRow> | null | undefined, today: string): PolicyLine[] {
  return [
    { kind: "ct" as const, label: "強制險", iso: String(row?.ct_date || "").slice(0, 10), renewedAt: row?.ct_renewed_at || null },
    { kind: "vo" as const, label: "任意險", iso: String(row?.vo_date || "").slice(0, 10), renewedAt: row?.vo_renewed_at || null },
  ].map((item) => ({
    ...item,
    days: daysUntil(item.iso, today),
    renewed: lineIsRenewed(item.renewedAt, item.iso, today),
  }));
}

export function minDays(row: Partial<CarRow> | null | undefined, today: string): number | null {
  const values = policyLines(row, today)
    .filter((item) => !item.renewed && item.days != null)
    .map((item) => item.days as number);
  if (!values.length) return null;
  return Math.min(...values);
}

export function upcomingLines(row: Partial<CarRow> | null | undefined, today: string, limit = 60): PolicyLine[] {
  return policyLines(row, today)
    .filter((item) => !item.renewed && item.days != null && item.days >= 0 && item.days <= limit)
    .sort((a, b) => (a.days as number) - (b.days as number) || a.label.localeCompare(b.label, "zh-Hant"));
}

export function isFullyRenewed(row: Partial<CarRow> | null | undefined, today: string): boolean {
  const lines = policyLines(row, today).filter((item) => item.iso);
  return lines.length > 0 && lines.every((item) => item.renewed);
}

export function defaultCtRenewYears(carType: unknown): 1 | 2 {
  return isMotorcycleType(carType) ? 2 : 1;
}

export function addYearsIso(iso: unknown, years: number): string {
  const match = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  const y = Number(match[1]) + Number(years);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const exact = validDate(y, m, d);
  if (exact) return isoFromParts(exact.y, exact.m, exact.d);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return isoFromParts(y, m, Math.min(d, last));
}

export function applyLineRenewal(
  row: CarRow,
  kind: string,
  years: number,
  at: Date = new Date(),
): CarRow | CarError {
  if (kind !== "ct" && kind !== "vo") return { error: "請選擇險種" };
  const count = Number(years);
  if (kind === "vo" && count !== 1) return { error: "任意險一次續保 1 年" };
  if (count !== 1 && count !== 2) return { error: "請選擇續保 1 年或 2 年" };
  const dateKey = kind === "ct" ? "ct_date" : "vo_date";
  const prevKey = kind === "ct" ? "ct_prev_date" : "vo_prev_date";
  const atKey = kind === "ct" ? "ct_renewed_at" : "vo_renewed_at";
  const current = String(row?.[dateKey] || "").slice(0, 10);
  const next = addYearsIso(current, count);
  if (!next) return { error: "沒有到期日，無法續保" };
  const stamped = at instanceof Date ? at.toISOString() : "";
  if (!stamped) return { error: "續保時間不正確" };
  return {
    ...row,
    [dateKey]: next,
    [prevKey]: current,
    [atKey]: stamped,
  };
}

export function undoLineRenewal(row: CarRow, kind: string): CarRow | CarError {
  if (kind !== "ct" && kind !== "vo") return { error: "請選擇險種" };
  const dateKey = kind === "ct" ? "ct_date" : "vo_date";
  const prevKey = kind === "ct" ? "ct_prev_date" : "vo_prev_date";
  const atKey = kind === "ct" ? "ct_renewed_at" : "vo_renewed_at";
  if (!row?.[atKey] && !row?.[prevKey]) return { error: "這筆還沒有續保紀錄" };
  return {
    ...row,
    [dateKey]: row[prevKey] || row[dateKey] || null,
    [prevKey]: null,
    [atKey]: null,
  };
}

export function renewalExportStatus(row: Partial<CarRow>, today: string): string {
  return policyLines(row, today)
    .map((item) => {
      if (!item.iso) return `${item.label}未投保`;
      if (item.renewed) return `${item.label}已續保（${item.iso.replace(/-/g, "/")}）`;
      return `${item.label}未續保`;
    })
    .join("；");
}

export function withinWindow(row: Partial<CarRow>, today: string, limit: number): boolean {
  const days = minDays(row, today);
  return days != null && days >= 0 && days <= limit;
}

export function renewalStatus(days: number): { key: string; label: string } {
  if (days < 0) return { key: "expired", label: "⚫已過期" };
  if (days <= 7) return { key: "urgent", label: "🚨緊急" };
  if (days <= 30) return { key: "priority", label: "🔴優先處理" };
  if (days <= 60) return { key: "contact", label: "🟠提前聯絡" };
  if (days <= 90) return { key: "prep", label: "🟡預備" };
  return { key: "later", label: "⚪尚未提醒" };
}

export function dayPhrase(days: number): string {
  if (days < 0) return `已過期 ${Math.abs(days)} 天`;
  return `剩 ${days} 天`;
}

export function dateGap(ct: unknown, vo: unknown): number {
  const days = daysUntil(vo, ct);
  if (days == null) return 0;
  return Math.abs(days);
}

export function legacyPolicyEnd(row: Partial<CarRow> | null | undefined): string {
  const ct = String(row?.ct_date || "").slice(0, 10);
  const vo = String(row?.vo_date || "").slice(0, 10);
  if (ct || vo) return "";
  const end = String(row?.policy_end || "").slice(0, 10);
  return parseIso(end) != null ? end : "";
}

function parseIso(iso: unknown): number | null {
  const match = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const date = validDate(match[1], match[2], match[3]);
  return date ? Date.UTC(date.y, date.m - 1, date.d) : null;
}

function validDate(year: unknown, month: unknown, day: unknown): { y: number; m: number; d: number } | null {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return { y, m, d };
}

function isoFromParts(year: number, month: number, day: number): string {
  const date = validDate(year, month, day);
  if (!date) return "";
  return `${date.y}-${String(date.m).padStart(2, "0")}-${String(date.d).padStart(2, "0")}`;
}

export function excelSerialToIso(serial: number): string {
  const whole = Math.floor(Number(serial));
  if (!Number.isFinite(whole) || whole < 20000 || whole > 80000) return "";
  const date = new Date(Date.UTC(1899, 11, 30) + whole * 86400000);
  return isoFromParts(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function parseImportDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof value === "number") return excelSerialToIso(value);
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (/^\d+(\.\d+)?$/.test(text)) return excelSerialToIso(Number(text));
  const roc = text.match(/^(\d{1,3})[/.\\-](\d{1,2})[/.\\-](\d{1,2})/);
  if (roc) {
    const year = Number(roc[1]);
    return isoFromParts(year + 1911, Number(roc[2]), Number(roc[3]));
  }
  const western = text.match(/^(\d{4})[/.\\-](\d{1,2})[/.\\-](\d{1,2})/);
  if (western) return isoFromParts(Number(western[1]), Number(western[2]), Number(western[3]));
  return "";
}

type LooseInput = {
  name?: unknown;
  plate?: unknown;
  car_type?: unknown;
  ct_date?: unknown;
  vo_date?: unknown;
  note?: unknown;
} & Partial<RenewalFields>;

export function normalizeCarInput(input: LooseInput | null | undefined): { fields: CarFields } | CarError {
  const name = String(input?.name || "").trim();
  const plate = String(input?.plate || "").trim();
  const carType = resolvedCarType(input?.car_type || "");
  const ct = String(input?.ct_date || "").slice(0, 10);
  const vo = String(input?.vo_date || "").slice(0, 10);
  const note = String(input?.note || "").trim();
  if (!name) return { error: "請填客戶姓名" };
  if (name.length > 80) return { error: "姓名太長" };
  if (!plate) return { error: "請填車牌號碼" };
  if (plate.length > 20) return { error: "車牌太長" };
  if (carType.length > 40) return { error: "車種太長" };
  const ctIso = parseIso(ct) != null ? ct : "";
  const voIso = parseIso(vo) != null ? vo : "";
  if (!ctIso && !voIso) return { error: "請至少填一個到期日" };
  if (note.length > 2000) return { error: "備註太長" };
  return {
    fields: {
      name,
      plate,
      car_type: carType || null,
      ct_date: ctIso || null,
      vo_date: voIso || null,
      note: note || null,
    },
  };
}

export const RENEWAL_FIELD_KEYS = ["ct_renewed_at", "ct_prev_date", "vo_renewed_at", "vo_prev_date"] as const;

export function carWriteFields(
  input: LooseInput | null | undefined,
  existing: CarRow | null = null,
): { fields: CarFields & Partial<RenewalFields> } | CarError {
  const parsed = normalizeCarInput(input);
  if (isCarError(parsed)) return parsed;
  const fields: CarFields & Partial<RenewalFields> = { ...parsed.fields };
  for (const key of RENEWAL_FIELD_KEYS) {
    if (input && key in input) fields[key] = input[key] || null;
  }
  if (existing) {
    const oldCt = String(existing.ct_date || "").slice(0, 10);
    const newCt = String(fields.ct_date || "").slice(0, 10);
    const oldVo = String(existing.vo_date || "").slice(0, 10);
    const newVo = String(fields.vo_date || "").slice(0, 10);
    if (oldCt !== newCt && !(input && "ct_renewed_at" in input)) {
      fields.ct_renewed_at = null;
      fields.ct_prev_date = null;
    }
    if (oldVo !== newVo && !(input && "vo_renewed_at" in input)) {
      fields.vo_renewed_at = null;
      fields.vo_prev_date = null;
    }
  }
  return { fields };
}

function fieldOf(header: unknown): string {
  const key = compactHeader(header);
  for (const [field, aliases] of Object.entries(CAR_ALIASES)) {
    if ((aliases as readonly string[]).includes(key)) return field;
  }
  return "";
}

export function mapImportRecords(records: Record<string, unknown>[]): {
  error?: string;
  rows: CarFields[];
  skipped: number;
  samples?: number;
} {
  if (!Array.isArray(records) || !records.length) {
    return { error: "這個檔案沒有客戶資料", rows: [], skipped: 0 };
  }
  const map: Record<string, string> = {};
  for (const header of Object.keys(records[0] ?? {})) {
    const field = fieldOf(header);
    if (field && !map[field]) map[field] = header;
  }
  if (!map.name || !map.plate) {
    return { error: "找不到姓名或車牌欄位。請用範本的欄位名稱。", rows: [], skipped: 0 };
  }
  const rows: CarFields[] = [];
  let skipped = 0;
  let samples = 0;
  for (const record of records) {
    const draft = {
      name: record[map.name],
      plate: record[map.plate],
      car_type: map.cartype ? record[map.cartype] : "",
      ct_date: parseImportDate(map.ctdate ? record[map.ctdate] : ""),
      vo_date: parseImportDate(map.vodate ? record[map.vodate] : ""),
      note: map.note ? record[map.note] : "",
    };
    if (isCarSampleRow(draft)) {
      samples += 1;
      skipped += 1;
      continue;
    }
    const parsed = normalizeCarInput(draft);
    if (isCarError(parsed)) {
      skipped += 1;
      continue;
    }
    rows.push(parsed.fields);
  }
  return { rows, skipped, samples };
}

export function slashDate(iso: unknown): string {
  const text = String(iso || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text.replace(/-/g, "/") : "";
}

export function sortDays(row: Partial<CarRow>, today: string): number | null {
  const days = minDays(row, today);
  if (days != null) return days;
  const legacy = legacyPolicyEnd(row);
  if (!legacy) return null;
  return daysUntil(legacy, today);
}

export type CarLimit = "" | "7" | "30" | "60";

export function visibleCars(rows: CarRow[], today: string, limit: CarLimit, query: string): CarRow[] {
  let list = limit ? rows.filter((row) => withinWindow(row, today, Number(limit))) : rows.slice();
  const q = query.trim().toLowerCase();
  if (q) list = list.filter((row) => `${row.name} ${row.plate}`.toLowerCase().includes(q));
  list.sort((a, b) => {
    const aDone = isFullyRenewed(a, today);
    const bDone = isFullyRenewed(b, today);
    if (aDone !== bDone) return aDone ? 1 : -1;
    const left = sortDays(a, today);
    const right = sortDays(b, today);
    if (left == null && right == null) return String(a.name).localeCompare(String(b.name), "zh-Hant");
    if (left == null) return 1;
    if (right == null) return -1;
    return left - right || String(a.name).localeCompare(String(b.name), "zh-Hant");
  });
  return list;
}

export function windowCounts(rows: CarRow[], today: string): { all: number; d60: number; d30: number; d7: number } {
  return {
    all: rows.length,
    d60: rows.filter((row) => withinWindow(row, today, 60)).length,
    d30: rows.filter((row) => withinWindow(row, today, 30)).length,
    d7: rows.filter((row) => withinWindow(row, today, 7)).length,
  };
}

export type HomeCarEntry = {
  row: CarRow;
  lines: PolicyLine[];
  legacy: { iso: string; days: number } | null;
  days: number;
};

export function homeCarEntries(rows: CarRow[], today: string): HomeCarEntry[] {
  const items: HomeCarEntry[] = [];
  for (const row of rows) {
    const lines = upcomingLines(row, today, 60);
    const legacy = legacyPolicyEnd(row);
    const legacyDays = legacy ? daysUntil(legacy, today) : null;
    const showLegacy = lines.length === 0 && legacyDays != null && legacyDays >= 0 && legacyDays <= 60;
    if (!lines.length && !showLegacy) continue;
    const days = lines.length ? Math.min(...lines.map((line) => line.days as number)) : (legacyDays as number);
    items.push({
      row,
      lines,
      legacy: showLegacy ? { iso: legacy, days: legacyDays as number } : null,
      days,
    });
  }
  items.sort((a, b) => a.days - b.days || String(a.row.name).localeCompare(String(b.row.name), "zh-Hant"));
  return items;
}
