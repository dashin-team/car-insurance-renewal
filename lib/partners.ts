import { insertUser } from "@/lib/data";
import type { Db } from "@/lib/db";
import type { JobRank } from "@/lib/org";
import { hashPartnerPassword } from "@/lib/passwords";
import { DEFAULT_TEMPLATE } from "@/lib/template";

export type PartnerAccount = {
  username: string;
  displayName: string;
  jobRank: JobRank | null;
  district: string | null;
};

/** Partner usernames are the email local-part. Role is always agent at insert time. */
export const PARTNER_ACCOUNTS: readonly PartnerAccount[] = [
  { username: "venuse225", displayName: "林秋慧", jobRank: "DM", district: "秋藝區" },
  { username: "c2667712", displayName: "林秋速", jobRank: "CA", district: "秋藝區" },
  { username: "hmc", displayName: "黃明珠", jobRank: "CA", district: "秋藝區" },
  { username: "chendafu832", displayName: "陳達夫", jobRank: "CA", district: "秋藝區" },
  { username: "kenjical9413", displayName: "李健弘", jobRank: "CA", district: "秋藝區" },
  { username: "eileen070", displayName: "劉妍言", jobRank: "CA", district: "秋藝區" },
  { username: "sdream37", displayName: "郭欣怡", jobRank: "CA", district: "秋藝區" },
  { username: "kiwi8727", displayName: "梁仕翰", jobRank: "SP", district: "仕翰區" },
  { username: "jean91817", displayName: "李宜瑾", jobRank: "CA", district: "仕翰區" },
  { username: "tnd7537", displayName: "張富芳", jobRank: "SP", district: "富芳區" },
  { username: "miku900924", displayName: "劉維迅", jobRank: "CA", district: "富芳區" },
  { username: "pei2468", displayName: "黃敏瑜", jobRank: "SP", district: "敏瑜區" },
  { username: "ku0217", displayName: "古乃友", jobRank: "CA", district: "敏瑜區" },
  { username: "danny0905", displayName: "葉浩典", jobRank: "CA", district: "敏瑜區" },
  { username: "lian1107", displayName: "林秀蓮", jobRank: "UM", district: "秀蓮區" },
  { username: "boingood", displayName: "林柏穎", jobRank: "CA", district: "秀蓮區" },
  { username: "rick891018", displayName: "姚睿恩", jobRank: "CA", district: "秀蓮區" },
  { username: "superkai3", displayName: "蘇榮楷", jobRank: "SP", district: "榮楷區" },
  { username: "ki0125ss", displayName: "魏君諺", jobRank: "CA", district: "榮楷區" },
  { username: "dennis0715", displayName: "李國維", jobRank: "SP", district: "國維區" },
  { username: "tracy0916", displayName: "施秀涵", jobRank: "CA", district: "國維區" },
  { username: "ddcbest", displayName: "陳銘旭", jobRank: "UM", district: "銘旭區" },
  { username: "harpsophie27", displayName: "薛淑慧", jobRank: "CA", district: "銘旭區" },
  { username: "chentzuchin", displayName: "陳姿妗", jobRank: "CA", district: "銘旭區" },
  { username: "hua1106", displayName: "吳欣樺", jobRank: "UM", district: "欣樺區" },
  { username: "sesame", displayName: "吳琮翔", jobRank: "CA", district: "欣樺區" },
  { username: "loyi840804", displayName: "郭芷淇", jobRank: "CA", district: "欣樺區" },
  { username: "blackfluteyoyo05", displayName: "周文心", jobRank: "CA", district: "欣樺區" },
  { username: "eva318", displayName: "連依宣", jobRank: "CA", district: "欣樺區" },
  { username: "ying992", displayName: "何盈瑩", jobRank: "CA", district: "欣樺區" },
  { username: "a910330", displayName: "林建州", jobRank: "SP", district: "建州區" },
  { username: "chance5895698", displayName: "李承翰", jobRank: "SP", district: "承翰區" },
  { username: "eira201011", displayName: "吳憶汝", jobRank: "CA", district: "承翰區" },
  { username: "chiahsin", displayName: "陳佳欣", jobRank: "SP", district: "佳欣區" },
  { username: "yaxiu0919", displayName: "葉雅秀", jobRank: "CA", district: "佳欣區" },
  { username: "fly0428", displayName: "林欣蘭", jobRank: "SP", district: "佳區" },
  { username: "huei6208", displayName: "李俊輝", jobRank: "CA", district: "佳區" },
  { username: "meng32688", displayName: "呂孟純", jobRank: null, district: null },
  { username: "zongze", displayName: "李宗澤", jobRank: null, district: null },
  { username: "alice1998", displayName: "施芳汶", jobRank: null, district: null },
  { username: "md0621", displayName: "施淑云", jobRank: null, district: null },
  { username: "wayne1027", displayName: "陳韋達", jobRank: null, district: null },
  { username: "yun1801082", displayName: "黃秀芸", jobRank: null, district: null },
  { username: "emma1234", displayName: "蔡孟璇", jobRank: null, district: null },
];

export function partnerByUsername(username: string): PartnerAccount | undefined {
  const key = username.trim().toLowerCase();
  return PARTNER_ACCOUNTS.find((partner) => partner.username === key);
}

export function chartPartnersInDistrict(district: string, exceptUsername?: string): PartnerAccount[] {
  return PARTNER_ACCOUNTS.filter(
    (partner) => partner.district === district && partner.username !== exceptUsername,
  );
}

export function partnerInitialPassword(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const value = env.PARTNER_INITIAL_PASSWORD;
  if (!value) return undefined;
  return value;
}

function usernameKey(row: Record<string, unknown>): string {
  const value = row.username;
  return typeof value === "string" ? value.toLowerCase() : "";
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error === "object" && error !== null && "code" in error) {
    if ((error as { code?: unknown }).code === "23505") return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return /unique|duplicate key/i.test(message);
}

/**
 * Insert missing partner accounts when PARTNER_INITIAL_PASSWORD is set.
 * Existing usernames are skipped, so passwords and the admin account stay as they are.
 * Returns how many rows were inserted. The password is never logged.
 */
export async function seedPartnerAccounts(db: Db): Promise<number> {
  const password = partnerInitialPassword();
  if (password === undefined) return 0;
  if (password.length < 1 || password.length > 72) {
    console.info("[車險續保通知] 未建立夥伴帳號：PARTNER_INITIAL_PASSWORD 長度需為 1–72。");
    return 0;
  }

  const existing = await db.query("SELECT username FROM users");
  const have = new Set(existing.rows.map(usernameKey));
  const missing = PARTNER_ACCOUNTS.filter((partner) => !have.has(partner.username.toLowerCase()));
  if (missing.length === 0) return 0;

  const passwordHash = hashPartnerPassword(password);
  let created = 0;
  for (const partner of missing) {
    try {
      await insertUser(db, {
        username: partner.username,
        passwordHash,
        displayName: partner.displayName,
        role: "agent",
        messageTemplate: DEFAULT_TEMPLATE,
        canLogin: true,
        jobRank: partner.jobRank,
        district: partner.district,
      });
      created += 1;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  if (created > 0) {
    console.info(`[車險續保通知] 已建立 ${created} 位夥伴帳號`);
  }
  return created;
}

/**
 * Fill 職級 and 區 only while both are still unset and an admin has not saved the row.
 * Also corrects the known display name 林欣樺 to 吳欣樺 for hua1106.
 * Does not change passwords, roles, or 南恩.
 */
export async function applyOrgDefaults(db: Db): Promise<void> {
  for (const partner of PARTNER_ACCOUNTS) {
    if (!partner.jobRank && !partner.district) continue;
    await db.query(
      `UPDATE users
       SET job_rank = $2, district = $3
       WHERE lower(username) = lower($1)
         AND org_customized = false
         AND job_rank IS NULL
         AND district IS NULL`,
      [partner.username, partner.jobRank, partner.district],
    );
  }
  await db.query(
    `UPDATE users SET display_name = '吳欣樺'
     WHERE lower(username) = 'hua1106' AND display_name = '林欣樺'`,
  );
}
