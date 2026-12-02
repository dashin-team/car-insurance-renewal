import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { accountDeleteBlock, loginFailure, loginToggleBlock } from "@/lib/account-policy";

test("an unknown username is rejected and is not created by logging in", () => {
  assert.equal(
    loginFailure({
      found: false,
      typed: "not-a-partner",
      storedHash: "absent",
      canLogin: false,
      initialPassword: "not-a-partner",
    }),
    "帳號或密碼不正確。",
  );
  assert.equal(existsSync("app/signup/page.tsx"), false);
  const proxy = readFileSync("proxy.ts", "utf8");
  const actions = readFileSync("lib/actions.ts", "utf8");
  const db = readFileSync("lib/db.ts", "utf8");
  assert.equal(proxy.includes("/signup"), false);
  assert.equal(actions.includes("function signup"), false);
  assert.equal(actions.includes("signupAllowed"), false);
  assert.equal(db.includes("seedPartnerAccounts"), false);
  const login = actions.slice(
    actions.indexOf("export async function login"),
    actions.indexOf("export async function logout"),
  );
  assert.equal(/insertUser|seedPartner|seedMissing/.test(login), false);
});

test("delete keeps the last admin and requires confirmation when clients exist", () => {
  assert.equal(
    accountDeleteBlock({
      actorId: 1,
      targetId: 1,
      targetRole: "admin",
      adminCount: 2,
      clientCount: 0,
      confirmClients: false,
    }),
    "不能刪除正在使用的帳號。",
  );
  assert.equal(
    accountDeleteBlock({
      actorId: 1,
      targetId: 2,
      targetRole: "admin",
      adminCount: 1,
      clientCount: 0,
      confirmClients: false,
    }),
    "至少要保留一位管理員。",
  );
  assert.match(
    accountDeleteBlock({
      actorId: 1,
      targetId: 2,
      targetRole: "agent",
      adminCount: 1,
      clientCount: 3,
      confirmClients: false,
    }) ?? "",
    /客戶/,
  );
  assert.equal(
    accountDeleteBlock({
      actorId: 1,
      targetId: 2,
      targetRole: "agent",
      adminCount: 1,
      clientCount: 3,
      confirmClients: true,
    }),
    null,
  );
  assert.equal(
    accountDeleteBlock({
      actorId: 1,
      targetId: 2,
      targetRole: "agent",
      adminCount: 1,
      clientCount: 0,
      confirmClients: false,
    }),
    null,
  );
});

test("login cannot be disabled for yourself or the last admin", () => {
  assert.equal(
    loginToggleBlock({
      actorId: 1,
      targetId: 1,
      targetRole: "admin",
      targetCanLogin: true,
      nextCanLogin: false,
      enabledAdminCount: 2,
    }),
    "不能停用自己的登入。",
  );
  assert.equal(
    loginToggleBlock({
      actorId: 1,
      targetId: 2,
      targetRole: "admin",
      targetCanLogin: true,
      nextCanLogin: false,
      enabledAdminCount: 1,
    }),
    "至少要保留一位可以登入的管理員。",
  );
  assert.equal(
    loginToggleBlock({
      actorId: 1,
      targetId: 2,
      targetRole: "agent",
      targetCanLogin: true,
      nextCanLogin: false,
      enabledAdminCount: 1,
    }),
    null,
  );
  assert.equal(
    loginToggleBlock({
      actorId: 1,
      targetId: 2,
      targetRole: "admin",
      targetCanLogin: false,
      nextCanLogin: true,
      enabledAdminCount: 1,
    }),
    null,
  );
});
