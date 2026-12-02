import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { accountDeleteBlock, loginFailure, loginToggleBlock, partnerInitialResetError } from "@/lib/account-policy";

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

test("resetting to the shared initial password is only for a partner when that password is configured", () => {
  const initial = `K${randomBytes(2).toString("hex")}9`;
  assert.equal(
    partnerInitialResetError({ role: "admin", initialPassword: initial }),
    "只能把夥伴的密碼重設為共用初始密碼。",
  );
  assert.equal(
    partnerInitialResetError({ role: "agent", initialPassword: undefined }),
    "尚未設定共用初始密碼，無法重設。請改為設定一組新密碼。",
  );
  assert.equal(
    partnerInitialResetError({ role: "agent", initialPassword: "" }),
    "尚未設定共用初始密碼，無法重設。請改為設定一組新密碼。",
  );
  assert.equal(
    partnerInitialResetError({ role: "agent", initialPassword: "x".repeat(73) }),
    "尚未設定共用初始密碼，無法重設。請改為設定一組新密碼。",
  );
  assert.equal(partnerInitialResetError({ role: "agent", initialPassword: initial }), null);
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
