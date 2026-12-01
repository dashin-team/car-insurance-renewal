import type { ReminderLevel, Role } from "@/lib/constants";
import { bucketOf, daysUntil, monthKey, reminderLevel } from "@/lib/dates";
import type { Db, SqlRow } from "@/lib/db";
import { normalizePlate } from "@/lib/validators";
import type {
  AccountRow,
  ClientInput,
  ClientRecord,
  PolicyItem,
  ReminderItem,
} from "@/lib/types";

type Row = SqlRow;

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

export async function findUserByUsername(db: Db, username: string) {
  const result = await db.query(
    `SELECT id, username, password_hash, display_name, role, message_template
     FROM users WHERE lower(username) = lower($1)`,
    [username.trim()],
  );
  const row = result.rows[0];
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

export async function findUserById(db: Db, id: number) {
  const result = await db.query(
    `SELECT id, username, display_name, role, message_template
     FROM users WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: integer(row, "id"),
    username: text(row, "username"),
    displayName: text(row, "display_name"),
    role: text(row, "role") as Role,
    messageTemplate: text(row, "message_template"),
  };
}

export async function insertUser(
  db: Db,
  input: {
    username: string;
    passwordHash: string;
    displayName: string;
    role: Role;
    messageTemplate: string;
  },
): Promise<number> {
  const result = await db.query<{ id: number | string }>(
    `INSERT INTO users (username, password_hash, display_name, role, message_template, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      input.username,
      input.passwordHash,
      input.displayName,
      input.role,
      input.messageTemplate,
      new Date().toISOString(),
    ],
  );
  return Number(result.rows[0]?.id);
}

export async function updateDisplayName(db: Db, userId: number, displayName: string) {
  await db.query("UPDATE users SET display_name = $1 WHERE id = $2", [displayName, userId]);
}

export async function updatePasswordHash(db: Db, userId: number, passwordHash: string) {
  await db.query("UPDATE users SET password_hash = $1 WHERE id = $2", [passwordHash, userId]);
}

export async function deleteSessionsForUser(db: Db, userId: number) {
  await db.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
}

export async function updateTemplate(db: Db, userId: number, template: string) {
  await db.query("UPDATE users SET message_template = $1 WHERE id = $2", [template, userId]);
}

export async function updateRole(db: Db, userId: number, role: Role) {
  await db.query("UPDATE users SET role = $1 WHERE id = $2", [role, userId]);
}

export async function deleteUser(db: Db, userId: number) {
  await db.query("DELETE FROM users WHERE id = $1", [userId]);
}

export async function countAdmins(db: Db): Promise<number> {
  const result = await db.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin'");
  return integer(result.rows[0] ?? {}, "count");
}

export async function listAccounts(db: Db): Promise<AccountRow[]> {
  const result = await db.query(
    `SELECT u.id, u.username, u.display_name, u.role, u.created_at,
            (SELECT COUNT(*)::int FROM clients c WHERE c.user_id = u.id) AS client_count
     FROM users u
     ORDER BY u.id`,
  );
  return result.rows.map((row) => ({
    id: integer(row, "id"),
    username: text(row, "username"),
    displayName: text(row, "display_name"),
    role: text(row, "role") as Role,
    createdAt: text(row, "created_at"),
    clientCount: integer(row, "client_count"),
  }));
}

export async function listClients(db: Db, userId: number): Promise<ClientRecord[]> {
  const result = await db.query(
    `SELECT ${CLIENT_COLUMNS} FROM clients WHERE user_id = $1 ORDER BY policy_end ASC, name ASC`,
    [userId],
  );
  return result.rows.map(mapClient);
}

export async function getClient(
  db: Db,
  userId: number,
  clientId: number,
): Promise<ClientRecord | null> {
  const result = await db.query(
    `SELECT ${CLIENT_COLUMNS} FROM clients WHERE id = $1 AND user_id = $2`,
    [clientId, userId],
  );
  const row = result.rows[0];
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

export async function insertClient(db: Db, userId: number, input: ClientInput): Promise<number> {
  const now = new Date().toISOString();
  const result = await db.query<{ id: number | string }>(
    `INSERT INTO clients (
      user_id, name, contact, plate, car_model, insurer, policy_number,
      policy_start, policy_end, coverage_notes, premium, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING id`,
    clientValues(input, userId, now),
  );
  return Number(result.rows[0]?.id);
}

export async function updateClient(
  db: Db,
  userId: number,
  clientId: number,
  input: ClientInput,
): Promise<boolean> {
  const now = new Date().toISOString();
  const result = await db.query(
    `UPDATE clients SET
      name = $1, contact = $2, plate = $3, car_model = $4, insurer = $5, policy_number = $6,
      policy_start = $7, policy_end = $8, coverage_notes = $9, premium = $10, updated_at = $11
     WHERE id = $12 AND user_id = $13`,
    [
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
    ],
  );
  return result.rowCount > 0;
}

export async function deleteClient(db: Db, userId: number, clientId: number): Promise<boolean> {
  const result = await db.query("DELETE FROM clients WHERE id = $1 AND user_id = $2", [
    clientId,
    userId,
  ]);
  return result.rowCount > 0;
}

export async function insertClients(db: Db, userId: number, rows: ClientInput[]): Promise<number> {
  if (rows.length === 0) return 0;
  await db.transaction(async (tx) => {
    for (const row of rows) {
      const now = new Date().toISOString();
      await tx.query(
        `INSERT INTO clients (
          user_id, name, contact, plate, car_model, insurer, policy_number,
          policy_start, policy_end, coverage_notes, premium, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        clientValues(row, userId, now),
      );
    }
  });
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

export async function readKeys(db: Db, userId: number): Promise<Set<string>> {
  const result = await db.query("SELECT client_id, bucket FROM reminder_reads WHERE user_id = $1", [
    userId,
  ]);
  return new Set(result.rows.map((row) => `${integer(row, "client_id")}:${text(row, "bucket")}`));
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

export async function markReminderRead(
  db: Db,
  userId: number,
  clientId: number,
  bucket: ReminderLevel,
) {
  await db.query(
    `INSERT INTO reminder_reads (user_id, client_id, bucket, read_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, client_id, bucket)
     DO UPDATE SET read_at = EXCLUDED.read_at`,
    [userId, clientId, bucket, new Date().toISOString()],
  );
}

export async function markRemindersRead(
  db: Db,
  userId: number,
  items: { clientId: number; bucket: ReminderLevel }[],
) {
  if (items.length === 0) return;
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    for (const item of items) {
      await tx.query(
        `INSERT INTO reminder_reads (user_id, client_id, bucket, read_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, client_id, bucket)
         DO UPDATE SET read_at = EXCLUDED.read_at`,
        [userId, item.clientId, item.bucket, now],
      );
    }
  });
}

export function monthOptions(clients: ClientRecord[], today: string): string[] {
  const months = new Set<string>([monthKey(today)]);
  for (const client of clients) months.add(monthKey(client.policyEnd));
  return [...months].sort();
}
