import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import {
  deleteQuote,
  getQuote,
  insertClient,
  insertQuote,
  insertUser,
  listDistrictMembers,
  listQuotes,
  updateQuote,
} from "@/lib/data";
import { dueQuoteCount, parseQuoteFields } from "@/lib/quotes";
import { MIGRATIONS } from "@/lib/schema";
import { hashPassword } from "@/lib/passwords";
import { openDatabase } from "@/lib/test-db";
import { DEFAULT_TEMPLATE } from "@/lib/template";
import type { ClientInput, QuoteInput, QuoteRecord } from "@/lib/types";

const quote = (overrides: Partial<QuoteRecord> = {}): QuoteRecord => ({
  id: 1,
  userId: 1,
  clientId: null,
  clientName: null,
  clientPlate: null,
  customerName: "王小明",
  phone: "",
  plate: "",
  carType: "",
  manufactureYm: "",
  ctDate: null,
  voDate: null,
  coverages: [],
  appointmentDate: "2026-12-03",
  status: "待報價",
  note: "",
  createdAt: "",
  updatedAt: "",
  ...overrides,
});

const input = (overrides: Partial<QuoteInput> = {}): QuoteInput => ({
  customerName: "王小明",
  phone: "0912-000-111",
  plate: "ABC-1234",
  carType: "03 自用小客車",
  manufactureYm: "2019-04",
  ctDate: "2027-01-01",
  voDate: null,
  coverages: ["強制險", "第三人責任險"],
  appointmentDate: "2026-12-01",
  status: "待報價",
  note: "備註",
  clientId: null,
  ...overrides,
});

test("due quote badge counts 待報價 on or before today", () => {
  const today = "2026-12-03";
  assert.equal(
    dueQuoteCount(
      [
        quote({ id: 1, appointmentDate: "2026-12-03", status: "待報價" }),
        quote({ id: 2, appointmentDate: "2026-12-02", status: "待報價" }),
        quote({ id: 3, appointmentDate: "2026-12-04", status: "待報價" }),
        quote({ id: 4, appointmentDate: "2026-12-01", status: "已報價" }),
        quote({ id: 5, appointmentDate: null, status: "待報價" }),
      ],
      today,
    ),
    2,
  );
});

test("quote fields accept the booking form and reject unknown coverages", () => {
  const saved = parseQuoteFields({
    customerName: " 王小明 ",
    phone: "0912-000-111",
    plate: "abc-1234",
    carType: "03 自用小客車",
    manufactureYm: "2019-04",
    ctDate: "2027-01-01",
    voDate: "",
    coverages: ["強制險", "竊盜損失險"],
    appointmentDate: "2026-12-03",
    status: "",
    note: "備註",
    clientId: "",
  });
  assert.equal(saved.ok, true);
  if (saved.ok) {
    assert.equal(saved.value.customerName, "王小明");
    assert.equal(saved.value.plate, "ABC-1234");
    assert.equal(saved.value.status, "待報價");
    assert.deepEqual(saved.value.coverages, ["強制險", "竊盜損失險"]);
    assert.equal(saved.value.voDate, null);
  }
  assert.equal(
    parseQuoteFields({
      customerName: "王小明",
      phone: "",
      plate: "",
      carType: "",
      manufactureYm: "",
      ctDate: "",
      voDate: "",
      coverages: ["竞盜損失險"],
      appointmentDate: "",
      status: "待報價",
      note: "",
      clientId: "",
    }).ok,
    false,
  );
});

test("quote migration is idempotent and ordered after claim cases", () => {
  const quoteMigration = MIGRATIONS.find((migration) => migration.id === "20261204120000_quote_bookings");
  assert.ok(quoteMigration);
  assert.equal(quoteMigration.id > "20261202233000_claim_cases", true);
  assert.match(quoteMigration.statements.join("\n"), /CREATE TABLE IF NOT EXISTS quote_bookings/);
  assert.match(quoteMigration.statements.join("\n"), /CREATE INDEX IF NOT EXISTS/);
});

test("quote bookings stay with their owner", async () => {
  const db = await openDatabase({ seed: false });
  try {
    const ownerId = await insertUser(db, {
      username: "agent.lin",
      passwordHash: hashPassword(`local-${randomBytes(3).toString("hex")}`),
      displayName: "林夥伴",
      role: "agent",
      messageTemplate: DEFAULT_TEMPLATE,
      jobRank: "CA",
      district: "秋藝區",
    });
    const otherId = await insertUser(db, {
      username: "agent.chen",
      passwordHash: hashPassword(`local-${randomBytes(3).toString("hex")}`),
      displayName: "陳夥伴",
      role: "agent",
      messageTemplate: DEFAULT_TEMPLATE,
    });
    const supervisorId = await insertUser(db, {
      username: "supervisor.lin",
      passwordHash: hashPassword(`local-${randomBytes(3).toString("hex")}`),
      displayName: "林主管",
      role: "agent",
      messageTemplate: DEFAULT_TEMPLATE,
      jobRank: "UM",
      district: "秋藝區",
    });
    const client: ClientInput = {
      name: "測試客戶",
      plate: "AAA-1111",
      carType: "03 自用小客車",
      ctDate: "2026-12-20",
      voDate: null,
      note: "",
      ctRenewedAt: null,
      ctPrevDate: null,
      voRenewedAt: null,
      voPrevDate: null,
    };
    const ownClient = await insertClient(db, ownerId, client);
    const otherClient = await insertClient(db, otherId, client);
    const quoteId = await insertQuote(db, ownerId, input({ clientId: ownClient, customerName: "秘密報價客戶" }));
    assert.ok(quoteId);
    assert.equal(await insertQuote(db, ownerId, input({ clientId: otherClient })), null);
    assert.equal((await listQuotes(db, ownerId))[0]?.customerName, "秘密報價客戶");
    assert.equal((await listQuotes(db, otherId)).length, 0);
    assert.equal(await getQuote(db, otherId, quoteId), null);
    assert.equal(await updateQuote(db, otherId, quoteId, input({ customerName: "改不到" })), false);
    assert.equal(await deleteQuote(db, otherId, quoteId), false);
    const members = await listDistrictMembers(db, "秋藝區", supervisorId);
    assert.equal(JSON.stringify(members).includes("秘密報價客戶"), false);
    assert.equal(JSON.stringify(await listQuotes(db, supervisorId)).includes("秘密報價客戶"), false);
  } finally {
    await db.close();
  }
});
