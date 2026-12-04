import type { ReminderLevel, Role } from "@/lib/constants";
import { normalizePlate, scrubCarText } from "@/lib/car-intake";
import {
  carWriteFields,
  clientToRow,
  daysUntil,
  isCarError,
  legacyPolicyEnd,
  policyLines,
  type CarRow,
} from "@/lib/car-renewals";
import { reminderLevel } from "@/lib/dates";
import type { Db, SqlRow } from "@/lib/db";
import { isJobRank, type JobRank } from "@/lib/org";
import type {
  AccountRow,
  ClaimInput,
  ClaimRecord,
  ClientInput,
  ClientRecord,
  LoginEvent,
  QuoteInput,
  QuoteRecord,
  ReminderItem,
  TeamMemberStatus,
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
  if (value === null || value === undefined || value === "") return null;
  return integer(row, key);
}

function isoOrNull(value: string | null): string | null {
  if (!value) return null;
  const iso = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
}

function timestamp(row: Row, key: string): string | null {
  const value = row[key];
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function jobRankOf(row: Row): JobRank | null {
  const value = text(row, "job_rank");
  return isJobRank(value) ? value : null;
}

function districtOf(row: Row): string | null {
  const value = text(row, "district");
  return value || null;
}

export function isLoginEnabled(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") return value === "t" || value === "true" || value === "1";
  return false;
}

function mapClient(row: Row): ClientRecord {
  const ctDate = isoOrNull(nullableText(row, "ct_date"));
  const voDate = isoOrNull(nullableText(row, "vo_date"));
  const legacy = legacyPolicyEnd({
    ct_date: ctDate,
    vo_date: voDate,
    policy_end: nullableText(row, "policy_end"),
  });
  return {
    id: integer(row, "id"),
    userId: integer(row, "user_id"),
    name: text(row, "name"),
    plate: text(row, "plate"),
    carType: text(row, "car_type"),
    ctDate,
    voDate,
    note: text(row, "note"),
    ctRenewedAt: nullableText(row, "ct_renewed_at"),
    ctPrevDate: isoOrNull(nullableText(row, "ct_prev_date")),
    voRenewedAt: nullableText(row, "vo_renewed_at"),
    voPrevDate: isoOrNull(nullableText(row, "vo_prev_date")),
    legacyPolicyEnd: legacy || null,
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
  };
}

const CLIENT_COLUMNS = `id, user_id, name, plate, car_type, ct_date, vo_date, note,
  ct_renewed_at, ct_prev_date, vo_renewed_at, vo_prev_date, policy_end, created_at, updated_at`;

export async function findUserByUsername(db: Db, username: string) {
  const result = await db.query(
    `SELECT id, username, password_hash, display_name, role, message_template, can_login, job_rank, district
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
    canLogin: isLoginEnabled(row.can_login),
    jobRank: jobRankOf(row),
    district: districtOf(row),
  };
}

export async function findUserById(db: Db, id: number) {
  const result = await db.query(
    `SELECT id, username, display_name, role, message_template, can_login, job_rank, district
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
    canLogin: isLoginEnabled(row.can_login),
    jobRank: jobRankOf(row),
    district: districtOf(row),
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
    canLogin?: boolean;
    jobRank?: JobRank | null;
    district?: string | null;
    orgCustomized?: boolean;
  },
): Promise<number> {
  const result = await db.query<{ id: number | string }>(
    `INSERT INTO users (
      username, password_hash, display_name, role, message_template, can_login,
      job_rank, district, org_customized, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [
      input.username,
      input.passwordHash,
      input.displayName,
      input.role,
      input.messageTemplate,
      input.canLogin !== false,
      input.jobRank ?? null,
      input.district ?? null,
      input.orgCustomized === true,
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

export async function updateOrg(
  db: Db,
  userId: number,
  jobRank: JobRank | null,
  district: string | null,
) {
  await db.query(
    "UPDATE users SET job_rank = $2, district = $3, org_customized = true WHERE id = $1",
    [userId, jobRank, district],
  );
}

export async function listDistrictMembers(
  db: Db,
  district: string,
  exceptUserId: number,
): Promise<TeamMemberStatus[]> {
  const result = await db.query(
    `SELECT u.id, u.username, u.display_name, u.job_rank, u.district, u.last_login_at,
            (SELECT COUNT(*)::int FROM clients c WHERE c.user_id = u.id) AS client_count
     FROM users u
     WHERE u.district = $1 AND u.id <> $2
     ORDER BY u.display_name, u.username`,
    [district, exceptUserId],
  );
  return result.rows.map((row) => ({
    id: integer(row, "id"),
    username: text(row, "username"),
    displayName: text(row, "display_name"),
    jobRank: jobRankOf(row),
    district: districtOf(row),
    clientCount: integer(row, "client_count"),
    lastLoginAt: timestamp(row, "last_login_at"),
  }));
}

export async function updateCanLogin(db: Db, userId: number, canLogin: boolean) {
  await db.query("UPDATE users SET can_login = $1 WHERE id = $2", [canLogin, userId]);
}

export async function recordLogin(db: Db, userId: number, username: string, at = new Date()) {
  await db.query("UPDATE users SET last_login_at = $2 WHERE id = $1", [userId, at.toISOString()]);
  await db.query(
    "INSERT INTO login_events (user_id, username, logged_in_at) VALUES ($1, $2, $3)",
    [userId, username, at.toISOString()],
  );
}

export async function listLoginEvents(db: Db, limit = 200): Promise<LoginEvent[]> {
  const result = await db.query(
    `SELECT e.id, e.username, e.logged_in_at, u.display_name
     FROM login_events e
     LEFT JOIN users u ON u.id = e.user_id
     ORDER BY e.logged_in_at DESC, e.id DESC
     LIMIT $1`,
    [limit],
  );
  return result.rows.map((row) => ({
    id: integer(row, "id"),
    username: text(row, "username"),
    displayName: nullableText(row, "display_name"),
    loggedInAt: timestamp(row, "logged_in_at") ?? "",
  }));
}

export async function countClients(db: Db, userId: number): Promise<number> {
  const result = await db.query("SELECT COUNT(*)::int AS count FROM clients WHERE user_id = $1", [
    userId,
  ]);
  return integer(result.rows[0] ?? {}, "count");
}

export async function deleteUser(db: Db, userId: number) {
  await db.query("DELETE FROM users WHERE id = $1", [userId]);
}

export async function countAdmins(db: Db): Promise<number> {
  const result = await db.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin'");
  return integer(result.rows[0] ?? {}, "count");
}

export async function countEnabledAdmins(db: Db): Promise<number> {
  const result = await db.query(
    "SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND can_login = true",
  );
  return integer(result.rows[0] ?? {}, "count");
}

export async function listAccounts(db: Db): Promise<AccountRow[]> {
  const result = await db.query(
    `SELECT u.id, u.username, u.display_name, u.role, u.can_login, u.job_rank, u.district,
            u.created_at, u.last_login_at,
            (SELECT COUNT(*)::int FROM clients c WHERE c.user_id = u.id) AS client_count
     FROM users u
     ORDER BY u.id`,
  );
  return result.rows.map((row) => ({
    id: integer(row, "id"),
    username: text(row, "username"),
    displayName: text(row, "display_name"),
    role: text(row, "role") as Role,
    canLogin: isLoginEnabled(row.can_login),
    jobRank: jobRankOf(row),
    district: districtOf(row),
    createdAt: text(row, "created_at"),
    lastLoginAt: timestamp(row, "last_login_at"),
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

function storedCar(input: ClientInput, now: string) {
  return [
    input.name,
    input.plate,
    input.carType,
    input.ctDate,
    input.voDate,
    input.note,
    input.ctRenewedAt,
    input.ctPrevDate,
    input.voRenewedAt,
    input.voPrevDate,
    now,
  ];
}

export function inputFromWrite(
  fields: {
    name: string;
    plate: string;
    car_type: string | null;
    ct_date: string | null;
    vo_date: string | null;
    note: string | null;
  } & Partial<Pick<CarRow, "ct_renewed_at" | "ct_prev_date" | "vo_renewed_at" | "vo_prev_date">>,
  existing: CarRow | null,
): ClientInput {
  return {
    name: fields.name,
    plate: fields.plate,
    carType: fields.car_type || "",
    ctDate: fields.ct_date,
    voDate: fields.vo_date,
    note: fields.note || "",
    ctRenewedAt: "ct_renewed_at" in fields ? fields.ct_renewed_at ?? null : existing?.ct_renewed_at ?? null,
    ctPrevDate: "ct_prev_date" in fields ? fields.ct_prev_date ?? null : existing?.ct_prev_date ?? null,
    voRenewedAt: "vo_renewed_at" in fields ? fields.vo_renewed_at ?? null : existing?.vo_renewed_at ?? null,
    voPrevDate: "vo_prev_date" in fields ? fields.vo_prev_date ?? null : existing?.vo_prev_date ?? null,
  };
}

export async function insertClient(db: Db, userId: number, input: ClientInput): Promise<number> {
  const now = new Date().toISOString();
  const result = await db.query<{ id: number | string }>(
    `INSERT INTO clients (
      user_id, name, plate, car_type, ct_date, vo_date, note,
      ct_renewed_at, ct_prev_date, vo_renewed_at, vo_prev_date,
      contact, car_model, insurer, policy_number, policy_start, policy_end, coverage_notes, premium,
      created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11,
      '', '', '', '', NULL, NULL, '', NULL,
      $12, $12
    )
    RETURNING id`,
    [userId, ...storedCar(input, now)],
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
      name = $1, plate = $2, car_type = $3, ct_date = $4, vo_date = $5, note = $6,
      ct_renewed_at = $7, ct_prev_date = $8, vo_renewed_at = $9, vo_prev_date = $10,
      updated_at = $11
     WHERE id = $12 AND user_id = $13`,
    [...storedCar(input, now), clientId, userId],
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

export type IntakeSaveRow = {
  name: string;
  plate: string;
  car_type: string;
  ct_date: string;
  vo_date: string;
};

export async function saveIntakeRows(
  db: Db,
  userId: number,
  rows: IntakeSaveRow[],
): Promise<{ created: number; updated: number } | { error: string }> {
  if (!Array.isArray(rows) || rows.length === 0) return { error: "沒有可儲存的客戶" };
  if (rows.length > 2000) return { error: "一次最多儲存 2000 筆。" };
  const existing = await listClients(db, userId);
  const prepared: { input: ClientInput; id: number | null }[] = [];
  const seen = existing.map((client) => ({ id: client.id as number | null, row: clientToRow(client) }));
  for (const row of rows) {
    const draft = {
      name: scrubCarText(row.name),
      plate: normalizePlate(scrubCarText(row.plate)),
      car_type: scrubCarText(row.car_type),
      ct_date: row.ct_date,
      vo_date: row.vo_date,
    };
    const plate = normalizePlate(draft.plate);
    const found = seen.find((item) => normalizePlate(item.row.plate) === plate);
    const merged = found
      ? {
          name: draft.name,
          plate: draft.plate,
          car_type: draft.car_type || found.row.car_type || "",
          ct_date: draft.ct_date || found.row.ct_date || "",
          vo_date: draft.vo_date || found.row.vo_date || "",
          note: found.row.note || "",
        }
      : draft;
    const written = carWriteFields(merged, found?.row ?? null);
    if (isCarError(written)) return { error: written.error };
    const input = inputFromWrite(written.fields, found?.row ?? null);
    if (found?.id) {
      prepared.push({ input, id: found.id });
      found.row = {
        ...found.row,
        name: input.name,
        plate: input.plate,
        car_type: input.carType || null,
        ct_date: input.ctDate,
        vo_date: input.voDate,
        note: input.note || null,
        ct_renewed_at: input.ctRenewedAt,
        ct_prev_date: input.ctPrevDate,
        vo_renewed_at: input.voRenewedAt,
        vo_prev_date: input.voPrevDate,
      };
    } else if (found) {
      const pending = prepared.find((item) => item.id == null && normalizePlate(item.input.plate) === plate);
      if (pending) pending.input = input;
      found.row = {
        ...found.row,
        name: input.name,
        plate: input.plate,
        car_type: input.carType || null,
        ct_date: input.ctDate,
        vo_date: input.voDate,
        note: input.note || null,
      };
    } else {
      prepared.push({ input, id: null });
      seen.push({
        id: null,
        row: {
          name: input.name,
          plate: input.plate,
          car_type: input.carType || null,
          ct_date: input.ctDate,
          vo_date: input.voDate,
          note: input.note || null,
          ct_renewed_at: null,
          ct_prev_date: null,
          vo_renewed_at: null,
          vo_prev_date: null,
        },
      });
    }
  }
  let created = 0;
  let updated = 0;
  await db.transaction(async (tx) => {
    for (const item of prepared) {
      if (item.id != null) {
        const saved = await updateClient(tx, userId, item.id, item.input);
        if (!saved) throw new Error("找不到這筆客戶，或你沒有權限修改。");
        updated += 1;
      } else {
        await insertClient(tx, userId, item.input);
        created += 1;
      }
    }
  });
  return { created, updated };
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
      const row = clientToRow(client);
      const lines = policyLines(row, today).filter((line) => line.iso && !line.renewed && line.days != null);
      let label = "";
      let iso = "";
      let days: number | null = null;
      if (lines.length) {
        const soonest = lines.reduce((left, right) => ((left.days as number) <= (right.days as number) ? left : right));
        label = soonest.label;
        iso = soonest.iso;
        days = soonest.days;
      } else if (client.legacyPolicyEnd) {
        const legacyDays = daysUntil(client.legacyPolicyEnd, today);
        if (legacyDays == null) return null;
        label = "原到期日";
        iso = client.legacyPolicyEnd;
        days = legacyDays;
      }
      if (days == null) return null;
      const level = reminderLevel(days);
      if (!level) return null;
      return {
        client,
        days,
        level,
        label,
        iso,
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

const CLAIM_COLUMNS = `c.id, c.user_id, c.client_id, c.accident_person, c.accident_at,
  c.adjuster_name, c.adjuster_phone, c.status, c.progress, c.preliminary_applied_at,
  c.created_at, c.updated_at, cl.name AS client_name, cl.plate AS client_plate`;

function mapClaim(row: Row): ClaimRecord {
  return {
    id: integer(row, "id"),
    userId: integer(row, "user_id"),
    clientId: nullableInteger(row, "client_id"),
    clientName: nullableText(row, "client_name"),
    clientPlate: nullableText(row, "client_plate"),
    accidentPerson: text(row, "accident_person"),
    accidentAt: text(row, "accident_at"),
    adjusterName: text(row, "adjuster_name"),
    adjusterPhone: text(row, "adjuster_phone"),
    status: text(row, "status"),
    progress: text(row, "progress"),
    preliminaryAppliedAt: nullableText(row, "preliminary_applied_at"),
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
  };
}

async function claimClientId(db: Db, userId: number, clientId: number | null): Promise<number | null | false> {
  if (clientId == null) return null;
  const client = await getClient(db, userId, clientId);
  return client ? clientId : false;
}

export async function listClaims(db: Db, userId: number): Promise<ClaimRecord[]> {
  const result = await db.query(
    `SELECT ${CLAIM_COLUMNS}
     FROM claim_cases c
     LEFT JOIN clients cl ON cl.id = c.client_id AND cl.user_id = c.user_id
     WHERE c.user_id = $1
     ORDER BY c.accident_at DESC, c.id DESC`,
    [userId],
  );
  return result.rows.map(mapClaim);
}

export async function getClaim(db: Db, userId: number, claimId: number): Promise<ClaimRecord | null> {
  const result = await db.query(
    `SELECT ${CLAIM_COLUMNS}
     FROM claim_cases c
     LEFT JOIN clients cl ON cl.id = c.client_id AND cl.user_id = c.user_id
     WHERE c.id = $1 AND c.user_id = $2`,
    [claimId, userId],
  );
  const row = result.rows[0];
  return row ? mapClaim(row) : null;
}

export async function insertClaim(db: Db, userId: number, input: ClaimInput): Promise<number | null> {
  const clientId = await claimClientId(db, userId, input.clientId);
  if (clientId === false) return null;
  const now = new Date().toISOString();
  const result = await db.query<{ id: number | string }>(
    `INSERT INTO claim_cases (
      user_id, client_id, accident_person, accident_at, adjuster_name, adjuster_phone,
      status, progress, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
    RETURNING id`,
    [
      userId,
      clientId,
      input.accidentPerson,
      input.accidentAt,
      input.adjusterName,
      input.adjusterPhone,
      input.status,
      input.progress,
      now,
    ],
  );
  return Number(result.rows[0]?.id);
}

export async function updateClaim(
  db: Db,
  userId: number,
  claimId: number,
  input: ClaimInput,
): Promise<boolean> {
  const clientId = await claimClientId(db, userId, input.clientId);
  if (clientId === false) return false;
  const result = await db.query(
    `UPDATE claim_cases SET
      client_id = $1, accident_person = $2, accident_at = $3, adjuster_name = $4,
      adjuster_phone = $5, status = $6, progress = $7, updated_at = $8
     WHERE id = $9 AND user_id = $10`,
    [
      clientId,
      input.accidentPerson,
      input.accidentAt,
      input.adjusterName,
      input.adjusterPhone,
      input.status,
      input.progress,
      new Date().toISOString(),
      claimId,
      userId,
    ],
  );
  return result.rowCount > 0;
}

export async function deleteClaim(db: Db, userId: number, claimId: number): Promise<boolean> {
  const result = await db.query("DELETE FROM claim_cases WHERE id = $1 AND user_id = $2", [claimId, userId]);
  return result.rowCount > 0;
}

export async function markClaimPreliminaryApplied(db: Db, userId: number, claimId: number): Promise<boolean> {
  const existing = await getClaim(db, userId, claimId);
  if (!existing) return false;
  if (existing.preliminaryAppliedAt) return true;
  const now = new Date().toISOString();
  await db.query(
    `UPDATE claim_cases
     SET preliminary_applied_at = $1, updated_at = $1
     WHERE id = $2 AND user_id = $3 AND preliminary_applied_at IS NULL`,
    [now, claimId, userId],
  );
  return true;
}

const QUOTE_COLUMNS = `q.id, q.user_id, q.client_id, q.customer_name, q.phone, q.plate, q.car_type,
  q.manufacture_ym, q.ct_date, q.vo_date, q.coverages, q.appointment_date, q.status, q.note,
  q.created_at, q.updated_at, cl.name AS client_name, cl.plate AS client_plate`;

function mapQuote(row: Row): QuoteRecord {
  return {
    id: integer(row, "id"),
    userId: integer(row, "user_id"),
    clientId: nullableInteger(row, "client_id"),
    clientName: nullableText(row, "client_name"),
    clientPlate: nullableText(row, "client_plate"),
    customerName: text(row, "customer_name"),
    phone: text(row, "phone"),
    plate: text(row, "plate"),
    carType: text(row, "car_type"),
    manufactureYm: text(row, "manufacture_ym"),
    ctDate: isoOrNull(nullableText(row, "ct_date")),
    voDate: isoOrNull(nullableText(row, "vo_date")),
    coverages: text(row, "coverages")
      .split("、")
      .map((item) => item.trim())
      .filter(Boolean),
    appointmentDate: isoOrNull(nullableText(row, "appointment_date")),
    status: text(row, "status"),
    note: text(row, "note"),
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
  };
}

export async function listQuotes(db: Db, userId: number): Promise<QuoteRecord[]> {
  const result = await db.query(
    `SELECT ${QUOTE_COLUMNS}
     FROM quote_bookings q
     LEFT JOIN clients cl ON cl.id = q.client_id AND cl.user_id = q.user_id
     WHERE q.user_id = $1
     ORDER BY q.appointment_date ASC NULLS LAST, q.id ASC`,
    [userId],
  );
  return result.rows.map(mapQuote);
}

export async function getQuote(db: Db, userId: number, quoteId: number): Promise<QuoteRecord | null> {
  const result = await db.query(
    `SELECT ${QUOTE_COLUMNS}
     FROM quote_bookings q
     LEFT JOIN clients cl ON cl.id = q.client_id AND cl.user_id = q.user_id
     WHERE q.id = $1 AND q.user_id = $2`,
    [quoteId, userId],
  );
  const row = result.rows[0];
  return row ? mapQuote(row) : null;
}

export async function insertQuote(db: Db, userId: number, input: QuoteInput): Promise<number | null> {
  const clientId = await claimClientId(db, userId, input.clientId);
  if (clientId === false) return null;
  const now = new Date().toISOString();
  const result = await db.query<{ id: number | string }>(
    `INSERT INTO quote_bookings (
      user_id, client_id, customer_name, phone, plate, car_type, manufacture_ym,
      ct_date, vo_date, coverages, appointment_date, status, note, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $14)
    RETURNING id`,
    [
      userId,
      clientId,
      input.customerName,
      input.phone,
      input.plate,
      input.carType,
      input.manufactureYm,
      input.ctDate,
      input.voDate,
      input.coverages.join("、"),
      input.appointmentDate,
      input.status,
      input.note,
      now,
    ],
  );
  return Number(result.rows[0]?.id);
}

export async function updateQuote(
  db: Db,
  userId: number,
  quoteId: number,
  input: QuoteInput,
): Promise<boolean> {
  const clientId = await claimClientId(db, userId, input.clientId);
  if (clientId === false) return false;
  const result = await db.query(
    `UPDATE quote_bookings SET
      client_id = $1, customer_name = $2, phone = $3, plate = $4, car_type = $5,
      manufacture_ym = $6, ct_date = $7, vo_date = $8, coverages = $9,
      appointment_date = $10, status = $11, note = $12, updated_at = $13
     WHERE id = $14 AND user_id = $15`,
    [
      clientId,
      input.customerName,
      input.phone,
      input.plate,
      input.carType,
      input.manufactureYm,
      input.ctDate,
      input.voDate,
      input.coverages.join("、"),
      input.appointmentDate,
      input.status,
      input.note,
      new Date().toISOString(),
      quoteId,
      userId,
    ],
  );
  return result.rowCount > 0;
}

export async function deleteQuote(db: Db, userId: number, quoteId: number): Promise<boolean> {
  const result = await db.query("DELETE FROM quote_bookings WHERE id = $1 AND user_id = $2", [quoteId, userId]);
  return result.rowCount > 0;
}

