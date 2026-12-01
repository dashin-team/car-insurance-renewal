import assert from "node:assert/strict";
import test from "node:test";
import { findUserByUsername, getClient, insertClient, insertUser, listClients } from "@/lib/data";
import { openDatabase } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { DEFAULT_TEMPLATE } from "@/lib/template";
import type { ClientInput } from "@/lib/types";

const sample = (plate: string): ClientInput => ({
  name: "測試客戶",
  contact: "0912000000",
  plate,
  carModel: "Altis",
  insurer: "富邦產險",
  policyNumber: plate,
  policyStart: "2025-12-01",
  policyEnd: "2026-12-20",
  coverageNotes: "強制險",
  premium: 12000,
});

test("password hash verifies only the original password", () => {
  const hash = hashPassword("sample-password-1");
  assert.equal(verifyPassword("sample-password-1", hash), true);
  assert.equal(verifyPassword("wrong-password", hash), false);
});

test("first admin password comes from INITIAL_ADMIN_PASSWORD or is generated once", () => {
  const previous = process.env.INITIAL_ADMIN_PASSWORD;
  const originalInfo = console.info;
  try {
    process.env.INITIAL_ADMIN_PASSWORD = "from-env-only";
    const fromEnv = openDatabase(":memory:");
    const envAdmin = findUserByUsername(fromEnv, "admin");
    assert.ok(envAdmin);
    assert.equal(verifyPassword("from-env-only", envAdmin.passwordHash), true);
    fromEnv.close();

    delete process.env.INITIAL_ADMIN_PASSWORD;
    const messages: string[] = [];
    console.info = (...args: unknown[]) => {
      messages.push(args.map(String).join(" "));
    };
    const generated = openDatabase(":memory:");
    const generatedAdmin = findUserByUsername(generated, "admin");
    assert.ok(generatedAdmin);
    assert.equal(messages.length, 1);
    const logged = messages[0]?.match(/密碼：([^。\s]+)/)?.[1];
    assert.ok(logged);
    assert.equal(logged.length >= 16, true);
    assert.equal(verifyPassword(logged, generatedAdmin.passwordHash), true);
    generated.close();
  } finally {
    console.info = originalInfo;
    if (previous === undefined) delete process.env.INITIAL_ADMIN_PASSWORD;
    else process.env.INITIAL_ADMIN_PASSWORD = previous;
  }
});

test("each user only sees their own clients", () => {
  const db = openDatabase(":memory:", { seed: false });
  const template = DEFAULT_TEMPLATE;
  const adminId = insertUser(db, {
    username: "admin",
    passwordHash: hashPassword("sample-password-1"),
    displayName: "系統管理員",
    role: "admin",
    messageTemplate: template,
  });
  const agentId = insertUser(db, {
    username: "agent.lin",
    passwordHash: hashPassword("partner-pass"),
    displayName: "林夥伴",
    role: "agent",
    messageTemplate: template,
  });
  const adminClient = insertClient(db, adminId, sample("AAA-1111"));
  insertClient(db, agentId, sample("BBB-2222"));

  assert.deepEqual(
    listClients(db, agentId).map((client) => client.plate),
    ["BBB-2222"],
  );
  assert.equal(getClient(db, agentId, adminClient), null);
  assert.equal(getClient(db, adminId, adminClient)?.plate, "AAA-1111");
  db.close();
});
