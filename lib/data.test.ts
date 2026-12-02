import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import {
  deleteUser,
  findUserByUsername,
  getClient,
  insertClient,
  insertUser,
  listAccounts,
  listClients,
  listLoginEvents,
  markReminderRead,
  readKeys,
  recordLogin,
  saveIntakeRows,
  updateCanLogin,
  updateClient,
} from "@/lib/data";
import { databaseUrlFromEnv, prepareDatabase } from "@/lib/db";
import { formatTaipeiLogin } from "@/lib/dates";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { MIGRATIONS, migrationSql } from "@/lib/schema";
import { openDatabase } from "@/lib/test-db";
import { DEFAULT_TEMPLATE } from "@/lib/template";
import type { ClientInput } from "@/lib/types";

const sample = (plate: string): ClientInput => ({
  name: "測試客戶",
  plate,
  carType: "03 自用小客車",
  ctDate: "2026-12-20",
  voDate: null,
  note: "備註",
  ctRenewedAt: null,
  ctPrevDate: null,
  voRenewedAt: null,
  voPrevDate: null,
});

test("password hash verifies only the original password", () => {
  const hash = hashPassword("sample-password-1");
  assert.equal(verifyPassword("sample-password-1", hash), true);
  assert.equal(verifyPassword("wrong-password", hash), false);
});

test("database url prefers Netlify Database, then the legacy name, then DATABASE_URL", () => {
  assert.equal(
    databaseUrlFromEnv({
      NETLIFY_DB_URL: "postgres://netlify.example/app",
      NETLIFY_DATABASE_URL: "postgres://legacy.example/app",
      DATABASE_URL: "postgres://neon.example/app",
    }),
    "postgres://netlify.example/app",
  );
  assert.equal(
    databaseUrlFromEnv({
      NETLIFY_DATABASE_URL: "postgres://legacy.example/app",
      DATABASE_URL: "postgres://neon.example/app",
    }),
    "postgres://legacy.example/app",
  );
  assert.equal(
    databaseUrlFromEnv({ DATABASE_URL: "postgres://neon.example/app" }),
    "postgres://neon.example/app",
  );
  assert.equal(databaseUrlFromEnv({}), undefined);
});

test("committed Netlify migrations match the schema applied at startup", () => {
  assert.ok(MIGRATIONS.length >= 2);
  for (const migration of MIGRATIONS) {
    const disk = readFileSync(`netlify/database/migrations/${migration.id}.sql`, "utf8");
    assert.equal(disk, migrationSql(migration));
  }
});

test("first admin password comes from INITIAL_ADMIN_PASSWORD or is generated once", async () => {
  const previousPassword = process.env.INITIAL_ADMIN_PASSWORD;
  const previousUsername = process.env.ADMIN_USERNAME;
  const previousPartner = process.env.PARTNER_INITIAL_PASSWORD;
  const originalInfo = console.info;
  try {
    delete process.env.PARTNER_INITIAL_PASSWORD;
    process.env.ADMIN_USERNAME = "admin";
    process.env.INITIAL_ADMIN_PASSWORD = "from-env-only";
    const fromEnv = await openDatabase();
    const envAdmin = await findUserByUsername(fromEnv, "admin");
    assert.ok(envAdmin);
    assert.equal(verifyPassword("from-env-only", envAdmin.passwordHash), true);
    await prepareDatabase(fromEnv);
    const again = await findUserByUsername(fromEnv, "ADMIN");
    assert.equal(again?.passwordHash, envAdmin.passwordHash);
    await fromEnv.close();

    delete process.env.INITIAL_ADMIN_PASSWORD;
    const messages: string[] = [];
    console.info = (...args: unknown[]) => {
      messages.push(args.map(String).join(" "));
    };
    const generated = await openDatabase();
    const generatedAdmin = await findUserByUsername(generated, "admin");
    assert.ok(generatedAdmin);
    assert.equal(messages.length, 1);
    const logged = messages[0]?.match(/密碼：([^。\s]+)/)?.[1];
    assert.ok(logged);
    assert.equal(logged.length >= 16, true);
    assert.equal(verifyPassword(logged, generatedAdmin.passwordHash), true);
    await prepareDatabase(generated);
    assert.equal(messages.length, 1);
    await generated.close();
  } finally {
    console.info = originalInfo;
    if (previousPassword === undefined) delete process.env.INITIAL_ADMIN_PASSWORD;
    else process.env.INITIAL_ADMIN_PASSWORD = previousPassword;
    if (previousUsername === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = previousUsername;
    if (previousPartner === undefined) delete process.env.PARTNER_INITIAL_PASSWORD;
    else process.env.PARTNER_INITIAL_PASSWORD = previousPartner;
  }
});

test("initial admin username may be non-ASCII, such as 南恩", async () => {
  const previousPassword = process.env.INITIAL_ADMIN_PASSWORD;
  const previousUsername = process.env.ADMIN_USERNAME;
  const previousPartner = process.env.PARTNER_INITIAL_PASSWORD;
  try {
    delete process.env.PARTNER_INITIAL_PASSWORD;
    process.env.ADMIN_USERNAME = "南恩";
    process.env.INITIAL_ADMIN_PASSWORD = "office-pass-1";
    const db = await openDatabase();
    const admin = await findUserByUsername(db, "南恩");
    assert.ok(admin);
    assert.equal(admin.username, "南恩");
    assert.equal(admin.role, "admin");
    assert.equal(verifyPassword("office-pass-1", admin.passwordHash), true);
    assert.equal(admin.canLogin, true);
    await db.close();
  } finally {
    if (previousPassword === undefined) delete process.env.INITIAL_ADMIN_PASSWORD;
    else process.env.INITIAL_ADMIN_PASSWORD = previousPassword;
    if (previousUsername === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = previousUsername;
    if (previousPartner === undefined) delete process.env.PARTNER_INITIAL_PASSWORD;
    else process.env.PARTNER_INITIAL_PASSWORD = previousPartner;
  }
});

test("successful login time stays on the account and in history", async () => {
  const db = await openDatabase({ seed: false });
  try {
    const userId = await insertUser(db, {
      username: "agent.lin",
      passwordHash: hashPassword("sample-password-1"),
      displayName: "林夥伴",
      role: "agent",
      messageTemplate: DEFAULT_TEMPLATE,
    });
    assert.equal((await listAccounts(db)).find((account) => account.id === userId)?.lastLoginAt, null);
    const at = new Date("2026-12-01T16:23:00.000Z");
    await recordLogin(db, userId, "agent.lin", at);
    const account = (await listAccounts(db)).find((row) => row.id === userId);
    assert.equal(account?.lastLoginAt ? formatTaipeiLogin(account.lastLoginAt) : "", "2026/12/2 00:23");
    assert.equal((await listLoginEvents(db))[0]?.username, "agent.lin");
    assert.equal((await listLoginEvents(db))[0]?.displayName, "林夥伴");
    await deleteUser(db, userId);
    const after = await listLoginEvents(db);
    assert.equal(after[0]?.username, "agent.lin");
    assert.equal(after[0]?.displayName, null);
    assert.equal(await getClient(db, userId, 1), null);
  } finally {
    await db.close();
  }
});

test("each user only sees their own clients", async () => {
  const db = await openDatabase({ seed: false });
  try {
    const template = DEFAULT_TEMPLATE;
    const adminId = await insertUser(db, {
      username: "admin",
      passwordHash: hashPassword("sample-password-1"),
      displayName: "系統管理員",
      role: "admin",
      messageTemplate: template,
    });
    const agentId = await insertUser(db, {
      username: "agent.lin",
      passwordHash: hashPassword("partner-pass"),
      displayName: "林夥伴",
      role: "agent",
      messageTemplate: template,
    });
    const found = await findUserByUsername(db, "AGENT.LIN");
    assert.equal(found?.id, agentId);
    const adminClient = await insertClient(db, adminId, sample("AAA-1111"));
    await insertClient(db, agentId, sample("BBB-2222"));

    assert.deepEqual(
      (await listClients(db, agentId)).map((client) => client.plate),
      ["BBB-2222"],
    );
    assert.equal(await getClient(db, agentId, adminClient), null);
    assert.equal((await getClient(db, adminId, adminClient))?.plate, "AAA-1111");

    await insertClient(db, adminId, sample("CCC-3333"));
    assert.deepEqual(
      (await listClients(db, adminId)).map((client) => client.plate).sort(),
      ["AAA-1111", "CCC-3333"],
    );
    await markReminderRead(db, adminId, adminClient, "d30");
    await markReminderRead(db, adminId, adminClient, "d30");
    assert.equal((await readKeys(db, adminId)).has(`${adminClient}:d30`), true);
    assert.equal((await readKeys(db, agentId)).size, 0);

    await deleteUser(db, agentId);
    assert.deepEqual(await listClients(db, agentId), []);
    assert.equal((await getClient(db, adminId, adminClient))?.plate, "AAA-1111");

    const accounts = await listAccounts(db);
    const adminAccount = accounts.find((account) => account.id === adminId);
    assert.equal(adminAccount?.canLogin, true);
    await updateCanLogin(db, adminId, false);
    assert.equal((await findUserByUsername(db, "admin"))?.canLogin, false);
    await updateCanLogin(db, adminId, true);
    assert.equal((await listAccounts(db)).find((account) => account.id === adminId)?.canLogin, true);
  } finally {
    await db.close();
  }
});

test("old single policy_end stays unlabeled, and the same plate updates without touching it", async () => {
  const db = await openDatabase({ seed: false });
  try {
    const userId = await insertUser(db, {
      username: "agent.lin",
      passwordHash: hashPassword("partner-pass"),
      displayName: "林夥伴",
      role: "agent",
      messageTemplate: DEFAULT_TEMPLATE,
    });
    await db.query(
      `INSERT INTO clients (user_id, name, plate, policy_end, contact, insurer, created_at, updated_at)
       VALUES ($1, '舊客戶', 'OLD-1001', '2026-12-15', '0912000000', '舊公司', $2, $2)`,
      [userId, new Date().toISOString()],
    );
    const [legacy] = await listClients(db, userId);
    assert.ok(legacy);
    assert.equal(legacy.ctDate, null);
    assert.equal(legacy.voDate, null);
    assert.equal(legacy.legacyPolicyEnd, "2026-12-15");
    assert.equal(legacy.note, "");

    const saved = await saveIntakeRows(db, userId, [
      { name: "舊客戶", plate: "old1001", car_type: "轎車", ct_date: "2027-01-01", vo_date: "", },
    ]);
    assert.deepEqual(saved, { created: 0, updated: 1 });
    const updated = await getClient(db, userId, legacy.id);
    assert.equal(updated?.ctDate, "2027-01-01");
    assert.equal(updated?.voDate, null);
    assert.equal(updated?.carType, "03 自用小客車");
    assert.equal(updated?.legacyPolicyEnd, null);
    assert.equal(updated?.note, "");
    const raw = await db.query("SELECT contact, insurer, policy_end FROM clients WHERE id = $1", [legacy.id]);
    assert.equal(raw.rows[0]?.contact, "0912000000");
    assert.equal(raw.rows[0]?.insurer, "舊公司");
    assert.equal(String(raw.rows[0]?.policy_end).slice(0, 10), "2026-12-15");

    const again = await updateClient(db, userId, legacy.id, {
      ...sample("OLD-1001"),
      name: "舊客戶",
      ctDate: "2027-02-01",
      note: "A123456789 已約",
    });
    assert.equal(again, true);
  } finally {
    await db.close();
  }
});

test("existing users gain can_login true when the column is added", async () => {
  const client = new PGlite();
  try {
    const initial = MIGRATIONS.find((migration) => migration.id === "20261201120000_init");
    const added = MIGRATIONS.find((migration) => migration.id === "20261201183000_user_can_login");
    assert.ok(initial);
    assert.ok(added);
    for (const statement of initial.statements) await client.exec(statement);
    await client.query(
      `INSERT INTO users (username, password_hash, display_name, role, message_template, created_at)
       VALUES ('legacy', 'stored-marker', '舊帳號', 'agent', 'tmpl', '2026-01-01T00:00:00.000Z')`,
    );
    for (const statement of added.statements) await client.exec(statement);
    const result = await client.query<{ can_login: boolean }>(
      "SELECT can_login FROM users WHERE username = 'legacy'",
    );
    assert.equal(result.rows[0]?.can_login, true);
  } finally {
    await client.close();
  }
});
