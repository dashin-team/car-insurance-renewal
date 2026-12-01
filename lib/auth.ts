import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS } from "@/lib/constants";
import { findUserById, isLoginEnabled } from "@/lib/data";
import { isJobRank, type JobRank } from "@/lib/org";
import { getDb } from "@/lib/db";
import type { SessionUser } from "@/lib/types";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function cookieSecure(): Promise<boolean> {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  const headerStore = await headers();
  return headerStore.get("x-forwarded-proto") === "https";
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString();
  const now = new Date().toISOString();
  const db = await getDb();
  await db.query(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)",
    [hashToken(token), userId, expires, now],
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await cookieSecure(),
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  }
  jar.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const result = await db.query<{
    id: number | string;
    username: string;
    display_name: string;
    role: "admin" | "agent";
    message_template: string;
    expires_at: string;
    can_login: unknown;
    job_rank: string | null;
    district: string | null;
  }>(
    `SELECT u.id, u.username, u.display_name, u.role, u.message_template, u.can_login,
            u.job_rank, u.district, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1`,
    [hashToken(token)],
  );
  const row = result.rows[0];
  if (!row) return null;
  if (row.expires_at <= new Date().toISOString() || !isLoginEnabled(row.can_login)) {
    await db.query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
    return null;
  }
  const rankValue = row.job_rank ?? "";
  const jobRank: JobRank | null = isJobRank(rankValue) ? rankValue : null;
  return {
    id: Number(row.id),
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    messageTemplate: row.message_template,
    jobRank,
    district: row.district || null,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

export function signupAllowed(): boolean {
  return process.env.ALLOW_SIGNUP !== "false";
}

export async function refreshUser(userId: number): Promise<SessionUser | null> {
  const user = await findUserById(await getDb(), userId);
  if (!user) return null;
  return user;
}
