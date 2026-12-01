import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import type { ReminderLevel, Role } from "@/lib/constants";
import { bucketOf, daysUntil, monthKey, reminderLevel } from "@/lib/dates";
import { normalizePlate } from "@/lib/validators";
import type {
  AccountRow,
  ClientInput,
  ClientRecord,
  PolicyItem,
  ReminderItem,
} from "@/lib/types";

type Row = Record<string, SQLOutputValue>;

function text(row: Row, key: string): string {
  const value = row[key];
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  return "";
}

function nullableText(row: Row, key: string): string | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  return text(row, key);
}

function integer(row: Row, key: string): number {
  const value = row[key];
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number") return value;
  return Number(value ?? 0);
}

function nullableInteger(row: Row, key: string): number | null {
  const value = row[key];
  if (value === null || value === undefined) return null;
  return integer(row, key);
}

function mapClient(row: Row): ClientRecord {
  return {
    id: integer(row, "id"),
    userId: integer(row, "user_id"),
    name: text(row, "name"),
    contact: text(row, "contact"),
    plate: text(row, "plate"),
    carModel: text(row, "car_model"),
    insurer: text(row, "insurer"),
    policyNumber: text(row, "policy_number"),
    policyStart: nullableText(row, "policy_start"),
    policyEnd: text(row, "policy_end"),
    coverageNotes: text(row, "coverage_notes"),
    premium: nullableInteger(row, "premium"),
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
  };
}

const CLIENT_COLUMNS = `id, user_id, name, contact, plate, car_model, insurer, policy_number,
  policy_start, policy_end, coverage_notes, premium, created_at, updated_at`;

export function findUserByUsername(db: DatabaseSync, username: string) {
  const row = db
    .prepare(
      `SELECT id, username, password_hash, display_name, role, message_template
       FROM users WHERE username = ? COLLATE NOCASE`,
    )
    .get(username.trim());
  if (!row) return null;
  return {
    id: integer(row, "id"),
    username: text(row, "username"),
    passwordHash: text(row, "password_hash"),
    displayName: text(row, "display_name"),
    role: text(row, "role") as Role,
    messageTemplate: text(row, "message_template"),
  };
}

export function findUserById(db: DatabaseSync, id: number) {
  const row = db
    .prepare(
      `SELECT id, username, display_name, role, message_template
       FROM users WHERE id = ?`,
    )
    .get(id);
  if (!row) return null;
  return {
    id: integer(row, "id"),
    username: text(row, "username"),
    displayName: text(row, "display_name"),
    role: text(row, "role") as Role,
    messageTemplate: text(row, "message_template"),
  };
}

export function insertUser(
  db: DatabaseSync,
  input: {
    username: string;
    passwordHash: string;
    displayName: string;
    role: Role;
    messageTemplate: string;
  },
): number {
  const result = db
    .prepare(
      `INSERT INTO users (username, password_hash, display_name, role, message_template, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.username,
      input.passwordHash,
      input.displayName,
      input.role,
      input.messageTemplate,
      new Date().toISOString(),
    );
  return Number(result.lastInsertRowid);
}

export function updateDisplayName(db: DatabaseSync, userId: number, displayName: string) {
  db.prepare("UPDATE users SET display_name = ? WHERE id = ?").run(displayName, userId);
}

export function updatePasswordHash(db: DatabaseSync, userId: number, passwordHash: string) {
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
}

export function deleteSessionsForUser(db: DatabaseSync, userId: number) {
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export function updateTemplate(db: DatabaseSync, userId: number, template: string) {
  db.prepare("UPDATE users SET message_template = ? WHERE id = ?").run(template, userId);
}

export function updateRole(db: DatabaseSync, userId: number, role: Role) {
  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, userId);
}

export function deleteUser(db: DatabaseSync, userId: number) {
  db.prepare("DELETE FROM users WHERE id = ?").run(userId);
}

export function countAdmins(db: DatabaseSync): number {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
    .get() as Row;
  return integer(row, "count");
}

export function listAccounts(db: DatabaseSync): AccountRow[] {
  const rows = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.role, u.created_at,
              (SELECT COUNT(*) FROM clients c WHERE c.user_id = u.id) AS client_count
       FROM users u
       ORDER BY u.id`,
    )
    .all() as Row[];
  return rows.map((row) => ({
    id: integer(row, "id"),
    username: text(row, "username"),
    displayName: text(row, "display_name"),
    role: text(row, "role") as Role,
    createdAt: text(row, "created_at"),
    clientCount: integer(row, "client_count"),
  }));
}

export function listClients(db: DatabaseSync, userId: number): ClientRecord[] {
  const rows = db
    .prepare(
      `SELECT ${CLIENT_COLUMNS} FROM clients WHERE user_id = ? ORDER BY policy_end ASC, name ASC`,
    )
    .all(userId) as Row[];
  return rows.map(mapClient);
}

export function getClient(
  db: DatabaseSync,
  userId: number,
  clientId: number,
): ClientRecord | null {
  const row = db
    .prepare(`SELECT ${CLIENT_COLUMNS} FROM clients WHERE id = ? AND user_id = ?`)
    .get(clientId, userId);
  return row ? mapClient(row) : null;
}

function clientValues(input: ClientInput, userId: number, now: string) {
  return [
    userId,
    input.name,
    input.contact,
    input.plate,
    input.carModel,
    input.insurer,
    input.policyNumber,
    input.policyStart,
    input.policyEnd,
    input.coverageNotes,
    input.premium,
    now,
    now,
  ];
}

export function insertClient(db: DatabaseSync, userId: number, input: ClientInput): number {
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO clients (
        user_id, name, contact, plate, car_model, insurer, policy_number,
        policy_start, policy_end, coverage_notes, premium, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(...clientValues(input, userId, now));
  return Number(result.lastInsertRowid);
}

export function updateClient(
  db: DatabaseSync,
  userId: number,
  clientId: number,
  input: ClientInput,
): boolean {
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `UPDATE clients SET
        name = ?, contact = ?, plate = ?, car_model = ?, insurer = ?, policy_number = ?,
        policy_start = ?, policy_end = ?, coverage_notes = ?, premium = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    )
    .run(
      input.name,
      input.contact,
      input.plate,
      input.carModel,
      input.insurer,
      input.policyNumber,
      input.policyStart,
      input.policyEnd,
      input.coverageNotes,
      input.premium,
      now,
      clientId,
      userId,
    );
  return Number(result.changes) > 0;
}

export function deleteClient(db: DatabaseSync, userId: number, clientId: number): boolean {
  const result = db
    .prepare("DELETE FROM clients WHERE id = ? AND user_id = ?")
    .run(clientId, userId);
  return Number(result.changes) > 0;
}

export function insertClients(db: DatabaseSync, userId: number, rows: ClientInput[]): number {
  if (rows.length === 0) return 0;
  const statement = db.prepare(
    `INSERT INTO clients (
      user_id, name, contact, plate, car_model, insurer, policy_number,
      policy_start, policy_end, coverage_notes, premium, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  db.exec("BEGIN");
  try {
    for (const row of rows) {
      const now = new Date().toISOString();
      statement.run(...clientValues(row, userId, now));
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return rows.length;
}

export function clientMatches(client: ClientRecord, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    client.name,
    client.contact,
    client.plate,
    client.carModel,
    client.insurer,
    client.policyNumber,
    client.coverageNotes,
  ]
    .join("\n")
    .toLowerCase();
  if (haystack.includes(q)) return true;
  const plateQuery = normalizePlate(query).toLowerCase();
  return plateQuery.length > 0 && normalizePlate(client.plate).toLowerCase().includes(plateQuery);
}

export function policiesFor(
  clients: ClientRecord[],
  today: string,
  month?: string,
): { items: PolicyItem[]; counts: Record<PolicyItem["bucket"], number> } {
  const counts = { expired: 0, d30: 0, d60: 0, d90: 0, later: 0 };
  const items = clients
    .filter((client) => !month || monthKey(client.policyEnd) === month)
    .map((client) => {
      const days = daysUntil(client.policyEnd, today);
      const bucket = bucketOf(days);
      counts[bucket] += 1;
      return { client, days, bucket };
    })
    .sort((a, b) => a.days - b.days || a.client.name.localeCompare(b.client.name, "zh-Hant"));
  return { items, counts };
}

export function readKeys(db: DatabaseSync, userId: number): Set<string> {
  const rows = db
    .prepare("SELECT client_id, bucket FROM reminder_reads WHERE user_id = ?")
    .all(userId) as Row[];
  return new Set(rows.map((row) => `${integer(row, "client_id")}:${text(row, "bucket")}`));
}

export function remindersFor(
  clients: ClientRecord[],
  reads: Set<string>,
  today: string,
): ReminderItem[] {
  return clients
    .map((client) => {
      const days = daysUntil(client.policyEnd, today);
      const level = reminderLevel(days);
      if (!level) return null;
      return {
        client,
        days,
        level,
        read: reads.has(`${client.id}:${level}`),
      };
    })
    .filter((item): item is ReminderItem => item !== null)
    .sort((a, b) => Number(a.read) - Number(b.read) || a.days - b.days);
}

export function markReminderRead(
  db: DatabaseSync,
  userId: number,
  clientId: number,
  bucket: ReminderLevel,
) {
  db.prepare(
    `INSERT INTO reminder_reads (user_id, client_id, bucket, read_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, client_id, bucket)
     DO UPDATE SET read_at = excluded.read_at`,
  ).run(userId, clientId, bucket, new Date().toISOString());
}

export function markRemindersRead(
  db: DatabaseSync,
  userId: number,
  items: { clientId: number; bucket: ReminderLevel }[],
) {
  if (items.length === 0) return;
  const statement = db.prepare(
    `INSERT INTO reminder_reads (user_id, client_id, bucket, read_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, client_id, bucket)
     DO UPDATE SET read_at = excluded.read_at`,
  );
  const now = new Date().toISOString();
  db.exec("BEGIN");
  try {
    for (const item of items) {
      statement.run(userId, item.clientId, item.bucket, now);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function monthOptions(clients: ClientRecord[], today: string): string[] {
  const months = new Set<string>([monthKey(today)]);
  for (const client of clients) months.add(monthKey(client.policyEnd));
  return [...months].sort();
}
