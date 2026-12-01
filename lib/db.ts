import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { hashPassword } from "@/lib/passwords";
import { DEFAULT_TEMPLATE } from "@/lib/template";

const globalForDb = globalThis as unknown as { nanenDb?: DatabaseSync };

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'agent')),
  message_template TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  plate TEXT NOT NULL,
  car_model TEXT NOT NULL DEFAULT '',
  insurer TEXT NOT NULL DEFAULT '',
  policy_number TEXT NOT NULL DEFAULT '',
  policy_start TEXT,
  policy_end TEXT NOT NULL,
  coverage_notes TEXT NOT NULL DEFAULT '',
  premium INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_clients_owner ON clients(user_id, policy_end);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS reminder_reads (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL,
  read_at TEXT NOT NULL,
  PRIMARY KEY (user_id, client_id, bucket)
);
`;

export function databasePath(): string {
  return process.env.DATABASE_PATH || join(process.cwd(), "data", "nanen.db");
}

export function openDatabase(filename: string, options?: { seed?: boolean }): DatabaseSync {
  if (filename !== ":memory:") {
    mkdirSync(dirname(filename), { recursive: true });
  }
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  if (filename !== ":memory:") db.exec("PRAGMA journal_mode = WAL");
  migrate(db);
  if (options?.seed !== false) ensureAdmin(db);
  return db;
}

function migrate(db: DatabaseSync) {
  const row = db.prepare("PRAGMA user_version").get() as { user_version?: number } | undefined;
  const version = Number(row?.user_version ?? 0);
  if (version < 1) {
    db.exec(SCHEMA);
    db.exec("PRAGMA user_version = 1");
  }
}

function initialAdminPassword(): { password: string; generated: boolean } {
  const fromEnv = process.env.INITIAL_ADMIN_PASSWORD;
  if (fromEnv) return { password: fromEnv, generated: false };
  return { password: randomBytes(18).toString("base64url"), generated: true };
}

function ensureAdmin(db: DatabaseSync) {
  const row = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (Number(row.count) > 0) return;
  const username = process.env.ADMIN_USERNAME?.trim() || "admin";
  const { password, generated } = initialAdminPassword();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (username, password_hash, display_name, role, message_template, created_at)
     VALUES (?, ?, ?, 'admin', ?, ?)`,
  ).run(username, hashPassword(password), "系統管理員", DEFAULT_TEMPLATE, now);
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

export function getDb(): DatabaseSync {
  if (!globalForDb.nanenDb) {
    globalForDb.nanenDb = openDatabase(databasePath());
  }
  return globalForDb.nanenDb;
}
