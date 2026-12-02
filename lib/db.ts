import { randomBytes } from "node:crypto";
import { applyOrgDefaults, seedPartnerAccounts } from "@/lib/partners";
import { hashPassword } from "@/lib/passwords";
import { MIGRATIONS } from "@/lib/schema";
import { DEFAULT_TEMPLATE } from "@/lib/template";

export type SqlRow = Record<string, unknown>;

export interface Db {
  query<T extends SqlRow = SqlRow>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; rowCount: number }>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

type QueryResultLike = {
  rows?: unknown;
  rowCount?: number | null;
};

type Queryable = {
  query(sql: string, params?: unknown[]): Promise<QueryResultLike>;
};

type PoolClientLike = Queryable & {
  release(): void;
};

type PoolLike = Queryable & {
  connect(): Promise<PoolClientLike>;
  end?: () => Promise<void>;
};

const ADVISORY_LOCK_KEY = 748_392_165;

const globalForDb = globalThis as unknown as { nanenDb?: Promise<Db> };

export function databaseUrlFromEnv(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const netlify = env.NETLIFY_DB_URL?.trim();
  if (netlify) return netlify;
  const legacy = env.NETLIFY_DATABASE_URL?.trim();
  if (legacy) return legacy;
  const generic = env.DATABASE_URL?.trim();
  if (generic) return generic;
  return undefined;
}

export function isUniqueViolation(error: unknown): boolean {
  if (typeof error === "object" && error !== null && "code" in error) {
    if ((error as { code?: unknown }).code === "23505") return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return /unique|duplicate key/i.test(message);
}

function rowsOf(result: QueryResultLike): { rows: SqlRow[]; rowCount: number } {
  const rows = Array.isArray(result.rows) ? (result.rows as SqlRow[]) : [];
  const rowCount = typeof result.rowCount === "number" ? result.rowCount : rows.length;
  return { rows, rowCount };
}

function wrapQueryable(client: Queryable, options?: { close?: () => Promise<void> }): Db {
  const db: Db = {
    async query<T extends SqlRow = SqlRow>(sql: string, params: unknown[] = []) {
      const result = rowsOf(await client.query(sql, params));
      return { rows: result.rows as T[], rowCount: result.rowCount };
    },
    async exec(sql) {
      await client.query(sql);
    },
    async transaction(fn) {
      return fn(db);
    },
    async close() {
      await options?.close?.();
    },
  };
  return db;
}

function wrapPool(pool: PoolLike): Db {
  return {
    async query<T extends SqlRow = SqlRow>(sql: string, params: unknown[] = []) {
      const result = rowsOf(await pool.query(sql, params));
      return { rows: result.rows as T[], rowCount: result.rowCount };
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async transaction(fn) {
      const client = await pool.connect();
      const tx = wrapQueryable(client);
      try {
        await client.query("BEGIN");
        const result = await fn(tx);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // The original error is the one that matters.
        }
        throw error;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end?.();
    },
  };
}

async function openPool(url: string): Promise<Db> {
  try {
    const { getDatabase } = await import("@netlify/database");
    const connection = getDatabase({ connectionString: url });
    return wrapPool(connection.pool as PoolLike);
  } catch {
    console.warn("[車險續保通知] 無法用 @netlify/database 連線，改用一般 Postgres 驅動。");
    const { default: pg } = await import("pg");
    return wrapPool(
      new pg.Pool({
        connectionString: url,
        max: 1,
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 10_000,
      }),
    );
  }
}

function initialAdminPassword(): { password: string; generated: boolean } {
  const fromEnv = process.env.INITIAL_ADMIN_PASSWORD;
  if (fromEnv) return { password: fromEnv, generated: false };
  return { password: randomBytes(18).toString("base64url"), generated: true };
}

async function ensureAdmin(db: Db) {
  const existing = await db.query<{ count: number | string }>(
    "SELECT COUNT(*)::int AS count FROM users",
  );
  if (Number(existing.rows[0]?.count ?? 0) > 0) return;
  const username = process.env.ADMIN_USERNAME?.trim() || "admin";
  const { password, generated } = initialAdminPassword();
  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO users (username, password_hash, display_name, role, message_template, created_at)
     VALUES ($1, $2, $3, 'admin', $4, $5)`,
    [username, hashPassword(password), "系統管理員", DEFAULT_TEMPLATE, now],
  );
  if (generated) {
    console.info(
      `[車險續保通知] 已建立初始管理員。帳號：${username} 密碼：${password}。此密碼只會顯示這一次，請登入後立刻到「設定」變更。`,
    );
    return;
  }
  console.info(
    `[車險續保通知] 已建立初始管理員。帳號：${username}。密碼來自 INITIAL_ADMIN_PASSWORD，請登入後立刻到「設定」變更。`,
  );
}

export async function prepareDatabase(db: Db, options?: { seed?: boolean }) {
  await db.transaction(async (tx) => {
    await tx.query("SELECT pg_advisory_xact_lock($1)", [ADVISORY_LOCK_KEY]);
    await tx.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      applied_at text NOT NULL
    )`);
    for (const migration of MIGRATIONS) {
      const applied = await tx.query("SELECT id FROM schema_migrations WHERE id = $1", [migration.id]);
      if (applied.rows.length > 0) continue;
      for (const statement of migration.statements) {
        await tx.exec(statement);
      }
      await tx.query(
        "INSERT INTO schema_migrations (id, applied_at) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING",
        [migration.id, new Date().toISOString()],
      );
    }
    if (options?.seed !== false) {
      await ensureAdmin(tx);
      await seedPartnerAccounts(tx);
      await applyOrgDefaults(tx);
    }
  });
}

export function getDb(): Promise<Db> {
  if (!globalForDb.nanenDb) {
    globalForDb.nanenDb = connect().catch((error) => {
      globalForDb.nanenDb = undefined;
      throw error;
    });
  }
  return globalForDb.nanenDb;
}

async function connect(): Promise<Db> {
  const url = databaseUrlFromEnv();
  if (!url) {
    throw new Error(
      "缺少 Postgres 連線字串。Netlify Database 會提供 NETLIFY_DB_URL；本機或 Neon 請設定 DATABASE_URL。",
    );
  }
  const db = await openPool(url);
  await prepareDatabase(db);
  return db;
}

export async function closeDatabase(): Promise<void> {
  const pending = globalForDb.nanenDb;
  globalForDb.nanenDb = undefined;
  if (!pending) return;
  const db = await pending;
  await db.close();
}
