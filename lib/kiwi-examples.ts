import { insertClaim, insertClient, insertQuote, findUserByUsername } from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import type { Db } from "@/lib/db";
import type { ClientInput } from "@/lib/types";

export const KIWI_EXAMPLE_USERNAME = "kiwi8727";
export const KIWI_EXAMPLE_NOTE = "範例資料，可刪除";

const PLATES = ["EXA-1001", "EXA-1002", "EXA-1003", "EXA-1004"] as const;

function shiftIso(iso: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + days);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function client(
  name: string,
  plate: string,
  carType: string,
  ctOffset: number,
  voOffset: number | null,
  today: string,
): ClientInput {
  return {
    name,
    plate,
    carType,
    ctDate: shiftIso(today, ctOffset),
    voDate: voOffset == null ? null : shiftIso(today, voOffset),
    note: KIWI_EXAMPLE_NOTE,
    ctRenewedAt: null,
    ctPrevDate: null,
    voRenewedAt: null,
    voPrevDate: null,
  };
}

export function kiwiExampleClients(today: string): ClientInput[] {
  return [
    client("範例王小明", PLATES[0], "03 自用小客車", 20, 35, today),
    client("範例林小華", PLATES[1], "01 普通重型機車", 50, null, today),
    client("範例陳過期", PLATES[2], "03 自用小客車", -21, -14, today),
    client("範例吳遠期", PLATES[3], "04 自用小貨車", 200, 220, today),
  ];
}

async function examplesAlreadyPresent(db: Db, userId: number): Promise<boolean> {
  const result = await db.query(
    `SELECT 1
     FROM clients
     WHERE user_id = $1
       AND (note LIKE $2 OR name LIKE '範例%' OR plate IN ($3, $4, $5, $6))
     UNION ALL
     SELECT 1
     FROM claim_cases
     WHERE user_id = $1
       AND (progress LIKE $2 OR accident_person LIKE '範例%')
     LIMIT 1`,
    [userId, `%${KIWI_EXAMPLE_NOTE}%`, ...PLATES],
  );
  return result.rows.length > 0;
}

async function exampleQuotesPresent(db: Db, userId: number): Promise<boolean> {
  const result = await db.query(
    `SELECT 1 FROM quote_bookings
     WHERE user_id = $1 AND (note LIKE $2 OR customer_name LIKE '範例%')
     LIMIT 1`,
    [userId, `%${KIWI_EXAMPLE_NOTE}%`],
  );
  return result.rows.length > 0;
}

async function insertExampleQuotes(db: Db, userId: number, today: string): Promise<number> {
  if (await exampleQuotesPresent(db, userId)) return 0;
  const linked = await db.query(
    "SELECT id FROM clients WHERE user_id = $1 AND plate = 'EXA-1001' ORDER BY id LIMIT 1",
    [userId],
  );
  const clientId = linked.rows[0] ? Number(linked.rows[0].id) : null;
  const rows = [
    {
      customerName: "範例報價王",
      phone: "0912-000-201",
      plate: "EXA-1001",
      carType: "03 自用小客車",
      manufactureYm: "2018-06",
      ctDate: shiftIso(today, 20),
      voDate: shiftIso(today, 35),
      coverages: ["強制險", "第三人責任險"],
      appointmentDate: shiftIso(today, -1),
      status: "待報價",
      note: KIWI_EXAMPLE_NOTE,
      clientId,
    },
    {
      customerName: "範例報價林",
      phone: "02-0000-0202",
      plate: "EXA-1002",
      carType: "01 普通重型機車",
      manufactureYm: "2021-03",
      ctDate: shiftIso(today, 50),
      voDate: null,
      coverages: ["車體損失險", "竊盜損失險"],
      appointmentDate: shiftIso(today, 14),
      status: "已報價",
      note: KIWI_EXAMPLE_NOTE,
      clientId: null,
    },
    {
      customerName: "範例報價陳",
      phone: "0918-000-203",
      plate: "",
      carType: "",
      manufactureYm: "",
      ctDate: null,
      voDate: null,
      coverages: ["道路救援"],
      appointmentDate: shiftIso(today, 0),
      status: "已成交",
      note: KIWI_EXAMPLE_NOTE,
      clientId: null,
    },
  ];
  for (const row of rows) {
    const id = await insertQuote(db, userId, row);
    if (id == null) throw new Error("範例報價單沒有寫入。");
  }
  return rows.length;
}

/**
 * Insert clearly fake clients, claims, and quote bookings for 梁仕翰 (kiwi8727) only.
 * Clients and claims are skipped when a 範例 row is already there. Quote bookings are
 * checked separately, so they can be added after older example data. Other partners
 * are not read or written. Returns how many rows were inserted.
 */
export async function seedKiwiExamples(db: Db, today = taipeiToday()): Promise<number> {
  const user = await findUserByUsername(db, KIWI_EXAMPLE_USERNAME);
  if (!user || user.username.toLowerCase() !== KIWI_EXAMPLE_USERNAME) return 0;
  let inserted = 0;
  if (!(await examplesAlreadyPresent(db, user.id))) {
    const clients = kiwiExampleClients(today);
    const ids: number[] = [];
    for (const row of clients) {
      ids.push(await insertClient(db, user.id, row));
    }
    const linked = ids[0] ?? null;
    const claims = [
    {
      accidentPerson: "範例事故甲",
      accidentAt: shiftIso(today, -45),
      adjusterName: "範例陳理賠",
      adjusterPhone: "0912-000-101",
      status: "處理中",
      progress: KIWI_EXAMPLE_NOTE,
      clientId: linked,
    },
    {
      accidentPerson: "範例事故乙",
      accidentAt: shiftIso(today, -4),
      adjusterName: "範例林理賠",
      adjusterPhone: "02-0000-0002",
      status: "待補件",
      progress: KIWI_EXAMPLE_NOTE,
      clientId: null,
    },
    {
      accidentPerson: "範例事故丙",
      accidentAt: shiftIso(today, -100),
      adjusterName: "範例周理賠",
      adjusterPhone: "0918-000-103",
      status: "已結案",
      progress: KIWI_EXAMPLE_NOTE,
      clientId: null,
    },
  ];
  for (const row of claims) {
    const id = await insertClaim(db, user.id, row);
    if (id == null) throw new Error("範例理賠沒有寫入。");
    if (row.status === "已結案") {
      const now = new Date().toISOString();
      await db.query(
        "UPDATE claim_cases SET preliminary_applied_at = $1 WHERE id = $2 AND user_id = $3",
        [now, id, user.id],
      );
    }
  }
    inserted += clients.length + claims.length;
  }
  inserted += await insertExampleQuotes(db, user.id, today);
  if (inserted > 0) console.info("[車險續保通知] 已為 kiwi8727 寫入範例客戶與理賠。");
  return inserted;
}
