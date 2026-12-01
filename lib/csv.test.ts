import assert from "node:assert/strict";
import test from "node:test";
import { clientsToCsv, parseClientCsv, parseCsv } from "@/lib/csv";
import type { ClientRecord } from "@/lib/types";

test("parses quoted commas and keeps valid rows when one row fails", () => {
  const text = [
    "客戶姓名,電話或LINE,車牌,車型,保險公司,保單號碼,起保日,到期日,保障內容,保費",
    '王小明,0912000111,ABC-1234,Corolla,富邦產險,P-1,2025-12-01,2026-12-01,"強制險,車體險",18600',
    "沒有車牌,0912, , , , , ,不是日期, , ",
  ].join("\n");
  const parsed = parseClientCsv(text);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0]?.name, "王小明");
  assert.equal(parsed.rows[0]?.coverageNotes, "強制險,車體險");
  assert.equal(parsed.rows[0]?.premium, 18600);
  assert.equal(parsed.errors.length, 1);
  assert.equal(parsed.errors[0]?.line, 3);
});

test("round-trips exported clients and quoted fields", () => {
  const client: ClientRecord = {
    id: 1,
    userId: 1,
    name: "林志明",
    contact: "LINE：zhi",
    plate: "XYZ-5678",
    carModel: "CR-V",
    insurer: "國泰產險",
    policyNumber: "CT-1",
    policyStart: "2025-12-08",
    policyEnd: "2026-12-08",
    coverageNotes: "強制險,竊盜",
    premium: 21400,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
  const csv = clientsToCsv([client]);
  assert.ok(csv.startsWith("\uFEFF"));
  const table = parseCsv(csv);
  assert.equal(table[1]?.[0], "林志明");
  assert.equal(table[1]?.[8], "強制險,竊盜");
  const parsed = parseClientCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows[0]?.plate, "XYZ-5678");
});
