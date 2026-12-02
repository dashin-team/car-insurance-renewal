import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { findUserByUsername, insertClient, insertUser, listDistrictMembers, updateDisplayName, updateOrg } from "@/lib/data";
import { isSupervisor } from "@/lib/org";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { seedMissingPartners } from "@/lib/partner-seed";
import { applyOrgDefaults, chartPartnersInDistrict, PARTNER_ACCOUNTS, seedPartnerAccounts } from "@/lib/partners";
import { openDatabase } from "@/lib/test-db";
import { DEFAULT_TEMPLATE } from "@/lib/template";
import type { ClientInput } from "@/lib/types";
import { validateDisplayName, validateUsername } from "@/lib/validators";

function sampleInitial(): string {
  return `K${randomBytes(2).toString("hex")}9`;
}

test("partner roster has 44 accounts, including 梁仕翰, and not the office admin", () => {
  assert.equal(PARTNER_ACCOUNTS.length, 44);
  assert.equal(new Set(PARTNER_ACCOUNTS.map((partner) => partner.username)).size, 44);
  assert.equal(PARTNER_ACCOUNTS.find((partner) => partner.username === "kiwi8727")?.displayName, "梁仕翰");
  assert.equal(PARTNER_ACCOUNTS.find((partner) => partner.username === "kiwi8727")?.jobRank, "SP");
  assert.equal(PARTNER_ACCOUNTS.find((partner) => partner.username === "hua1106")?.displayName, "吳欣樺");
  assert.equal(PARTNER_ACCOUNTS.find((partner) => partner.username === "hua1106")?.district, "欣樺區");
  assert.equal(PARTNER_ACCOUNTS.find((partner) => partner.username === "venuse225")?.jobRank, "DM");
  assert.equal(PARTNER_ACCOUNTS.find((partner) => partner.username === "venuse225")?.district, "秋藝區");
  assert.deepEqual(
    chartPartnersInDistrict("秋藝區", "venuse225").map((partner) => partner.displayName).sort(),
    ["劉妍言", "李健弘", "林秋速", "郭欣怡", "陳達夫", "黃明珠"].sort(),
  );
  assert.equal(chartPartnersInDistrict("秋藝區").some((partner) => partner.district !== "秋藝區"), false);
  assert.deepEqual(
    chartPartnersInDistrict("建州區").map((partner) => partner.username),
    ["a910330"],
  );
  assert.deepEqual(
    chartPartnersInDistrict("佳區").map((partner) => partner.displayName).sort(),
    ["李俊輝", "林欣蘭"].sort(),
  );
  const unassigned = ["meng32688", "zongze", "alice1998", "md0621", "wayne1027", "yun1801082", "emma1234"];
  assert.equal(unassigned.every((username) => {
    const partner = PARTNER_ACCOUNTS.find((item) => item.username === username);
    return partner?.jobRank === null && partner.district === null;
  }), true);
  assert.equal(isSupervisor("DM", "秋藝區"), true);
  assert.equal(isSupervisor("CA", "秋藝區"), false);
  assert.equal(isSupervisor("SP", null), false);
  assert.equal(isSupervisor("SP", "建州區"), true);
  assert.equal(
    PARTNER_ACCOUNTS.some((partner) => partner.username === "南恩" || partner.displayName === "南恩"),
    false,
  );
  assert.equal(
    PARTNER_ACCOUNTS.some((partner) => partner.displayName.includes("南恩通訊處")),
    false,
  );
  for (const partner of PARTNER_ACCOUNTS) {
    assert.equal(partner.username, partner.username.toLowerCase());
    assert.equal(validateUsername(partner.username), null);
    assert.equal(validateDisplayName(partner.displayName), null);
  }
});

test("partners are created only for missing usernames and the password is not logged", async () => {
  const previous = process.env.PARTNER_INITIAL_PASSWORD;
  const originalInfo = console.info;
  const messages: string[] = [];
  console.info = (...args: unknown[]) => {
    messages.push(args.map(String).join(" "));
  };
  try {
    delete process.env.PARTNER_INITIAL_PASSWORD;
    const quiet = await openDatabase({ seed: false });
    assert.equal(await seedPartnerAccounts(quiet), 0);
    assert.equal(await findUserByUsername(quiet, "kiwi8727"), null);
    await quiet.close();

    const secret = sampleInitial();
    assert.equal(secret.length < 8, true);
    process.env.PARTNER_INITIAL_PASSWORD = secret;
    messages.length = 0;
    const db = await openDatabase({ seed: false });
    const adminHash = hashPassword(`admin-${randomBytes(3).toString("hex")}`);
    await insertUser(db, {
      username: "南恩",
      passwordHash: adminHash,
      displayName: "南恩",
      role: "admin",
      messageTemplate: DEFAULT_TEMPLATE,
    });
    const existingHash = hashPassword(`keep-${randomBytes(3).toString("hex")}`);
    await insertUser(db, {
      username: "kiwi8727",
      passwordHash: existingHash,
      displayName: "不要改我",
      role: "admin",
      messageTemplate: DEFAULT_TEMPLATE,
      canLogin: false,
    });

    assert.equal(await seedPartnerAccounts(db), 43);
    if (messages.some((line) => line.includes(secret))) {
      throw new Error("seed log included the initial password");
    }
    assert.deepEqual(messages, ["[車險續保通知] 已建立 43 位夥伴帳號"]);

    const kept = await findUserByUsername(db, "kiwi8727");
    assert.equal(kept?.displayName, "不要改我");
    assert.equal(kept?.role, "admin");
    assert.equal(kept?.canLogin, false);
    assert.equal(kept?.passwordHash === existingHash, true);
    assert.equal(verifyPassword(secret, kept?.passwordHash ?? ""), false);

    const admin = await findUserByUsername(db, "南恩");
    assert.equal(admin?.role, "admin");
    assert.equal(admin?.displayName, "南恩");
    assert.equal(admin?.passwordHash === adminHash, true);
    assert.equal(verifyPassword(secret, admin?.passwordHash ?? ""), false);

    const fresh = await findUserByUsername(db, "ku0217");
    assert.equal(fresh?.displayName, "古乃友");
    assert.equal(fresh?.role, "agent");
    assert.equal(fresh?.canLogin, true);
    assert.equal(fresh?.passwordHash.startsWith("scrypt-fold$"), true);
    assert.equal(verifyPassword(secret, fresh?.passwordHash ?? ""), true);
    assert.equal(verifyPassword(secret.toLowerCase(), fresh?.passwordHash ?? ""), true);
    assert.equal(verifyPassword(secret.toUpperCase(), fresh?.passwordHash ?? ""), true);
    assert.equal(verifyPassword(secret.slice(0, -1) + "8", fresh?.passwordHash ?? ""), false);

    messages.length = 0;
    assert.equal(await seedPartnerAccounts(db), 0);
    assert.deepEqual(messages, []);
    assert.equal((await findUserByUsername(db, "ku0217"))?.passwordHash === fresh?.passwordHash, true);
    await db.close();

    messages.length = 0;
    process.env.PARTNER_INITIAL_PASSWORD = "x".repeat(73);
    const skipped = await openDatabase({ seed: false });
    assert.equal(await seedPartnerAccounts(skipped), 0);
    assert.equal(await findUserByUsername(skipped, "sesame"), null);
    if (messages.some((line) => line.includes("x".repeat(73)))) {
      throw new Error("seed log included the initial password");
    }
    assert.deepEqual(messages, ["[車險續保通知] 未建立夥伴帳號：PARTNER_INITIAL_PASSWORD 長度需為 1–72。"]);
    await skipped.close();
  } finally {
    console.info = originalInfo;
    if (previous === undefined) delete process.env.PARTNER_INITIAL_PASSWORD;
    else process.env.PARTNER_INITIAL_PASSWORD = previous;
  }
});

test("startup seed adds all 44 partners and leaves the admin password alone", async () => {
  const previousPartner = process.env.PARTNER_INITIAL_PASSWORD;
  const previousAdmin = process.env.INITIAL_ADMIN_PASSWORD;
  const previousUsername = process.env.ADMIN_USERNAME;
  const originalInfo = console.info;
  const messages: string[] = [];
  console.info = (...args: unknown[]) => {
    messages.push(args.map(String).join(" "));
  };
  try {
    const secret = sampleInitial();
    const adminPassword = `A${randomBytes(4).toString("hex")}`;
    process.env.PARTNER_INITIAL_PASSWORD = secret;
    process.env.INITIAL_ADMIN_PASSWORD = adminPassword;
    process.env.ADMIN_USERNAME = "南恩";
    const db = await openDatabase();
    if (messages.some((line) => line.includes(secret) || line.includes(adminPassword))) {
      throw new Error("startup log included a password");
    }
    assert.equal(messages.includes("[車險續保通知] 已建立 44 位夥伴帳號"), false);
    assert.equal(await findUserByUsername(db, "kiwi8727"), null);
    const before = await db.query("SELECT COUNT(*)::int AS count FROM users");
    assert.equal(Number(before.rows[0]?.count), 1);
    messages.length = 0;
    assert.equal(await seedMissingPartners(db), 44);
    if (messages.some((line) => line.includes(secret) || line.includes(adminPassword))) {
      throw new Error("startup log included a password");
    }
    assert.equal(messages.includes("[車險續保通知] 已建立 44 位夥伴帳號"), true);
    const admin = await findUserByUsername(db, "南恩");
    assert.equal(admin?.role, "admin");
    assert.equal(verifyPassword(adminPassword, admin?.passwordHash ?? ""), true);
    assert.equal(verifyPassword(adminPassword.toLowerCase(), admin?.passwordHash ?? ""), false);
    assert.equal(verifyPassword(secret, admin?.passwordHash ?? ""), false);
    const kiwi = await findUserByUsername(db, "kiwi8727");
    assert.equal(kiwi?.displayName, "梁仕翰");
    assert.equal(kiwi?.role, "agent");
    assert.equal(kiwi?.jobRank, "SP");
    assert.equal(kiwi?.district, "仕翰區");
    assert.equal(kiwi?.canLogin, true);
    const renamed = await findUserByUsername(db, "hua1106");
    assert.equal(renamed?.displayName, "吳欣樺");
    assert.equal(renamed?.district, "欣樺區");
    assert.equal(admin?.jobRank, null);
    assert.equal(admin?.district, null);
    assert.equal(kiwi?.passwordHash.startsWith("scrypt-fold$"), true);
    assert.equal(verifyPassword(secret, kiwi?.passwordHash ?? ""), true);
    assert.equal(verifyPassword(secret.toLowerCase(), kiwi?.passwordHash ?? ""), true);
    assert.equal(verifyPassword(secret.slice(0, -1) + "8", kiwi?.passwordHash ?? ""), false);
    const kiwiHash = kiwi?.passwordHash;
    messages.length = 0;
    assert.equal(await seedMissingPartners(db), 0);
    assert.deepEqual(messages, []);
    assert.equal((await findUserByUsername(db, "kiwi8727"))?.passwordHash, kiwiHash);
    const other = await findUserByUsername(db, "superkai3");
    assert.equal(other?.displayName, "蘇榮楷");
    assert.equal(other?.passwordHash === kiwi?.passwordHash, true);
    const count = await db.query("SELECT COUNT(*)::int AS count FROM users");
    assert.equal(Number(count.rows[0]?.count), 45);
    await db.close();
  } finally {
    console.info = originalInfo;
    if (previousPartner === undefined) delete process.env.PARTNER_INITIAL_PASSWORD;
    else process.env.PARTNER_INITIAL_PASSWORD = previousPartner;
    if (previousAdmin === undefined) delete process.env.INITIAL_ADMIN_PASSWORD;
    else process.env.INITIAL_ADMIN_PASSWORD = previousAdmin;
    if (previousUsername === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = previousUsername;
  }
});

test("org defaults fill empty rows, keep admin edits, and 轄下 stays inside one 區", async () => {
  const db = await openDatabase({ seed: false });
  try {
    const hash = hashPassword(`keep-${randomBytes(3).toString("hex")}`);
    const template = DEFAULT_TEMPLATE;
    const leadId = await insertUser(db, {
      username: "venuse225",
      passwordHash: hash,
      displayName: "林秋慧",
      role: "agent",
      messageTemplate: template,
    });
    const enteredId = await insertUser(db, {
      username: "c2667712",
      passwordHash: hash,
      displayName: "林秋速",
      role: "agent",
      messageTemplate: template,
    });
    const otherId = await insertUser(db, {
      username: "kiwi8727",
      passwordHash: hash,
      displayName: "梁仕翰",
      role: "agent",
      messageTemplate: template,
    });
    await insertUser(db, {
      username: "hua1106",
      passwordHash: hash,
      displayName: "林欣樺",
      role: "agent",
      messageTemplate: template,
    });
    await applyOrgDefaults(db);
    assert.equal((await findUserByUsername(db, "venuse225"))?.district, "秋藝區");
    assert.equal((await findUserByUsername(db, "hua1106"))?.displayName, "吳欣樺");
    assert.equal((await findUserByUsername(db, "kiwi8727"))?.district, "仕翰區");

    const client: ClientInput = {
      name: "不該出現在轄下",
      plate: "ABC-1234",
      carType: "",
      ctDate: "2026-12-31",
      voDate: null,
      note: "隱藏內容",
      ctRenewedAt: null,
      ctPrevDate: null,
      voRenewedAt: null,
      voPrevDate: null,
    };
    await insertClient(db, enteredId, client);
    await insertClient(db, otherId, client);
    const members = await listDistrictMembers(db, "秋藝區", leadId);
    assert.equal(members.some((member) => member.username === "kiwi8727"), false);
    assert.equal(members.some((member) => member.username === "venuse225"), false);
    const entered = members.find((member) => member.id === enteredId);
    assert.equal(entered?.clientCount, 1);
    assert.equal(JSON.stringify(entered).includes("ABC-1234"), false);
    assert.equal(JSON.stringify(entered).includes("不該出現在轄下"), false);

    await updateOrg(db, leadId, "CA", "秋藝區");
    await updateDisplayName(db, (await findUserByUsername(db, "hua1106"))?.id ?? 0, "自訂名稱");
    await applyOrgDefaults(db);
    const lead = await findUserByUsername(db, "venuse225");
    assert.equal(lead?.jobRank, "CA");
    assert.equal(lead?.district, "秋藝區");
    assert.equal((await findUserByUsername(db, "hua1106"))?.displayName, "自訂名稱");
  } finally {
    await db.close();
  }
});
