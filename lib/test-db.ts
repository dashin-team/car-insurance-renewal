import { PGlite } from "@electric-sql/pglite";
import { prepareDatabase, type Db, type SqlRow } from "@/lib/db";

type PgliteQueryable = {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown; affectedRows?: number }>;
  exec(sql: string): Promise<unknown>;
  transaction?<T>(fn: (tx: PgliteQueryable) => Promise<T>): Promise<T>;
  close?(): Promise<void>;
};

function wrap(client: PgliteQueryable, options?: { close?: () => Promise<void>; nested?: boolean }): Db {
  return {
    async query<T extends SqlRow = SqlRow>(sql: string, params: unknown[] = []) {
      const result = await client.query(sql, params);
      const rows = (Array.isArray(result.rows) ? result.rows : []) as T[];
      return { rows, rowCount: result.affectedRows ?? rows.length };
    },
    async exec(sql) {
      await client.exec(sql);
    },
    transaction(fn) {
      if (options?.nested || !client.transaction) return fn(wrap(client, { nested: true }));
      return client.transaction(async (tx) => fn(wrap(tx, { nested: true })));
    },
    async close() {
      await options?.close?.();
    },
  };
}

/** In-memory Postgres for tests. Does not read NETLIFY_DB_URL or DATABASE_URL. */
export async function openDatabase(options?: { seed?: boolean }): Promise<Db> {
  const client = new PGlite();
  const db = wrap(client, { close: () => client.close() });
  await prepareDatabase(db, options);
  return db;
}
