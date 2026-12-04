import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { preliminaryEligible } from "@/lib/claims";
import { daysUntil } from "@/lib/dates";
import {
  deleteClaim,
  findUserByUsername,
  insertClient,
  insertUser,
  listClaims,
  listClients,
  listQuotes,
  updateClient,
} from "@/lib/data";
import { KIWI_EXAMPLE_NOTE, KIWI_EXAMPLE_USERNAME, seedKiwiExamples } from "@/lib/kiwi-examples";
import { dueQuoteCount } from "@/lib/quotes";
import { seedMissingPartners } from "@/lib/partner-seed";
import { hashPassword } from "@/lib/passwords";
import { openDatabase } from "@/lib/test-db";
import { DEFAULT_TEMPLATE } from "@/lib/template";
import type { ClientInput } from "@/lib/types";

const today = "2026-12-03";

function person(username: string, displayName: string) {
  return {
    username,
    passwordHash: hashPassword(`local-${randomBytes(4).toString("hex")}`),
    displayName,
    role: "agent" as const,
    messageTemplate: DEFAULT_TEMPLATE,
  };
}

const otherClient: ClientInput = {
  name: "其他夥伴客戶",
  plate: "OTH-1001",
  carType: "03 自用小客車",
  ctDate: "2026-12-20",
  voDate: null,
  note: "不是範例",
  ctRenewedAt: null,
  ctPrevDate: null,
  voRenewedAt: null,
  voPrevDate: null,
};

test("kiwi examples are skipped when the account is missing and never touch other partners", async () => {
  const db = await openDatabase({ seed: false });
  try {
    assert.equal(await seedKiwiExamples(db, today), 0);
    const otherId = await insertUser(db, person("other.partner", "其他夥伴"));
    await insertClient(db, otherId, otherClient);
    assert.equal(await seedKiwiExamples(db, today), 0);
    assert.deepEqual(
      (await listClients(db, otherId)).map((client) => client.plate),
      ["OTH-1001"],
    );
    assert.equal((await listClaims(db, otherId)).length, 0);
  } finally {
    await db.close();
  }
});

test("kiwi examples insert once, stay editable, and keep the one-month case", async () => {
  const db = await openDatabase({ seed: false });
  try {
    const kiwiId = await insertUser(db, person(KIWI_EXAMPLE_USERNAME, "梁仕翰"));
    const otherId = await insertUser(db, person("other.partner", "其他夥伴"));
    await insertClient(db, otherId, otherClient);

    assert.equal(await seedKiwiExamples(db, today), 10);
    const clients = await listClients(db, kiwiId);
    const claims = await listClaims(db, kiwiId);
    const quotes = await listQuotes(db, kiwiId);
    assert.equal(clients.length, 4);
    assert.equal(claims.length, 3);
    assert.equal(quotes.length, 3);
    assert.equal(dueQuoteCount(quotes, today), 1);
    assert.equal(quotes.find((quote) => quote.customerName === "範例報價王")?.clientName, "範例王小明");
    assert.deepEqual(
      quotes.map((quote) => quote.appointmentDate),
      [...quotes.map((quote) => quote.appointmentDate)].sort((left, right) => String(left).localeCompare(String(right))),
    );
    assert.ok(clients.every((client) => client.name.startsWith("範例") && client.note === KIWI_EXAMPLE_NOTE));
    assert.ok(claims.every((claim) => claim.accidentPerson.startsWith("範例") && claim.progress === KIWI_EXAMPLE_NOTE));

    const soon = clients.filter((client) => client.ctDate && (daysUntil(client.ctDate, today) ?? 99) >= 0 && (daysUntil(client.ctDate, today) ?? 99) <= 60);
    const expired = clients.filter((client) => client.ctDate && (daysUntil(client.ctDate, today) ?? 0) < 0);
    const far = clients.filter((client) => client.ctDate && (daysUntil(client.ctDate, today) ?? 0) > 90);
    assert.equal(soon.length, 2);
    assert.equal(expired.length, 1);
    assert.equal(expired[0]?.name, "範例陳過期");
    assert.equal(far.length, 1);

    const oldClaim = claims.find((claim) => claim.accidentPerson === "範例事故甲");
    const recent = claims.find((claim) => claim.accidentPerson === "範例事故乙");
    const closed = claims.find((claim) => claim.accidentPerson === "範例事故丙");
    assert.equal(preliminaryEligible(oldClaim?.accidentAt ?? "", today), true);
    assert.equal(oldClaim?.clientName, "範例王小明");
    assert.equal(oldClaim?.adjusterPhone, "0912-000-101");
    assert.equal(preliminaryEligible(recent?.accidentAt ?? "", today), false);
    assert.equal(recent?.clientId, null);
    assert.equal(closed?.status, "已結案");
    assert.ok(closed?.preliminaryAppliedAt);

    assert.equal(await seedKiwiExamples(db, today), 0);
    assert.equal((await listClients(db, kiwiId)).length, 4);
    assert.equal((await listClaims(db, kiwiId)).length, 3);
    assert.deepEqual(
      (await listClients(db, otherId)).map((client) => client.name),
      ["其他夥伴客戶"],
    );

    const sample = clients.find((client) => client.name === "範例王小明");
    assert.ok(sample);
    assert.equal(
      await updateClient(db, kiwiId, sample.id, { ...sample, name: "範例王小明改", note: KIWI_EXAMPLE_NOTE }),
      true,
    );
    assert.equal((await listClients(db, kiwiId)).find((client) => client.id === sample.id)?.name, "範例王小明改");
    assert.ok(oldClaim);
    assert.equal(await deleteClaim(db, kiwiId, oldClaim.id), true);
    assert.equal(await seedKiwiExamples(db, today), 0);
    assert.equal((await listClaims(db, kiwiId)).length, 2);
    assert.equal((await listQuotes(db, kiwiId)).length, 3);
    assert.equal((await listClients(db, otherId)).length, 1);
  } finally {
    await db.close();
  }
});

test("example quote bookings are added even when example clients already exist", async () => {
  const db = await openDatabase({ seed: false });
  try {
    const kiwiId = await insertUser(db, person(KIWI_EXAMPLE_USERNAME, "梁仕翰"));
    const otherId = await insertUser(db, person("other.partner", "其他夥伴"));
    await insertClient(db, kiwiId, { ...otherClient, name: "範例舊客戶", note: KIWI_EXAMPLE_NOTE, plate: "OLD-9001" });
    await insertClient(db, otherId, otherClient);
    assert.equal(await seedKiwiExamples(db, today), 3);
    assert.deepEqual(
      (await listClients(db, kiwiId)).map((client) => client.name),
      ["範例舊客戶"],
    );
    assert.equal((await listClaims(db, kiwiId)).length, 0);
    assert.equal((await listQuotes(db, kiwiId)).map((quote) => quote.customerName).join(","), "範例報價王,範例報價陳,範例報價林");
    assert.equal(await seedKiwiExamples(db, today), 0);
    assert.equal((await listQuotes(db, kiwiId)).length, 3);
    assert.equal((await listQuotes(db, otherId)).length, 0);
    assert.equal((await listClients(db, otherId)).length, 1);
  } finally {
    await db.close();
  }
});

test("partner startup seeds kiwi examples without logging a password", async () => {
  const previous = process.env.PARTNER_INITIAL_PASSWORD;
  const originalInfo = console.info;
  const messages: string[] = [];
  console.info = (...args: unknown[]) => {
    messages.push(args.map(String).join(" "));
  };
  try {
    delete process.env.PARTNER_INITIAL_PASSWORD;
    const db = await openDatabase({ seed: false });
    await insertUser(db, person(KIWI_EXAMPLE_USERNAME, "梁仕翰"));
    assert.equal(await seedMissingPartners(db), 0);
    assert.equal((await listClients(db, (await findUserByUsername(db, KIWI_EXAMPLE_USERNAME))?.id ?? 0)).length, 4);
    assert.equal(await seedMissingPartners(db), 0);
    assert.equal(messages.filter((line) => line.includes("已為 kiwi8727 寫入範例")).length, 1);
    assert.equal(messages.some((line) => /password|密碼：/.test(line)), false);
    const other = await findUserByUsername(db, "superkai3");
    assert.equal(other, null);
    await db.close();
  } finally {
    console.info = originalInfo;
    if (previous === undefined) delete process.env.PARTNER_INITIAL_PASSWORD;
    else process.env.PARTNER_INITIAL_PASSWORD = previous;
  }
});
