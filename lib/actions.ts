"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import type { ReminderLevel } from "@/lib/constants";
import { accountDeleteBlock, loginDenial, loginToggleBlock, partnerInitialResetError } from "@/lib/account-policy";
import { applyLineRenewal, clientToRow, isCarError, undoLineRenewal } from "@/lib/car-renewals";
import { isJobRank, parseDistrict, parseJobRank } from "@/lib/org";
import { partnerByUsername } from "@/lib/partners";
import {
  countAdmins,
  countClients,
  countEnabledAdmins,
  deleteClaim,
  deleteClient,
  deleteQuote,
  deleteSessionsForUser,
  deleteUser,
  findUserById,
  findUserByUsername,
  getClient,
  insertClaim,
  insertClient,
  insertQuote,
  insertUser,
  listClients,
  markClaimPreliminaryApplied,
  markReminderRead,
  markRemindersRead,
  readKeys,
  recordLogin,
  remindersFor,
  saveIntakeRows,
  updateCanLogin,
  updateClaim,
  updateClient,
  updateQuote,
  updateDisplayName,
  updateOrg,
  updatePasswordHash,
  updateRole,
  type IntakeSaveRow,
} from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import { getDb, isUniqueViolation } from "@/lib/db";
import { DUMMY_PASSWORD_HASH, checkPassword, hashPartnerPassword, hashPassword, passwordAccepted } from "@/lib/passwords";
import { DEFAULT_TEMPLATE } from "@/lib/template";
import type { FieldErrors, FormState } from "@/lib/types";
import {
  carFromForm,
  claimFromForm,
  quoteFromForm,
  validateDisplayName,
  validateManagedPassword,
  validateOwnPassword,
  validateRole,
  validateUsername,
} from "@/lib/validators";
import { clearSession, createSession, requireAdmin, requireUser } from "@/lib/auth";

function revalidateClients() {
  revalidatePath("/");
  revalidatePath("/clients");
  revalidatePath("/claims");
  revalidatePath("/reminders");
}

function revalidateClaims() {
  revalidatePath("/");
  revalidatePath("/claims");
  revalidatePath("/", "layout");
}

function revalidateQuotes() {
  revalidatePath("/quotes");
  revalidatePath("/", "layout");
}

function asLevel(value: string): ReminderLevel | null {
  if (value === "expired" || value === "d7" || value === "d30" || value === "d60") return value;
  return null;
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const db = await getDb();
  const found = await findUserByUsername(db, username);
  const initialPassword = process.env.PARTNER_INITIAL_PASSWORD;
  const checked = checkPassword(password, found?.passwordHash ?? DUMMY_PASSWORD_HASH, initialPassword);
  const failure = loginDenial({
    found: Boolean(found),
    passwordOk: checked.ok,
    canLogin: found?.canLogin ?? false,
  });
  if (failure || !found) return { error: failure ?? "帳號或密碼不正確。", username };
  if (checked.upgradeHash && found.role === "agent") {
    await updatePasswordHash(db, found.id, checked.upgradeHash);
  }
  await recordLogin(db, found.id, found.username);
  await createSession(found.id);
  redirect("/");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}

export async function saveCar(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const rawId = String(formData.get("id") ?? "");
  const db = await getDb();
  if (!rawId) {
    const parsed = carFromForm(formData, null);
    if (!parsed.ok) return { error: parsed.error };
    await insertClient(db, user.id, parsed.value);
    revalidateClients();
    return { ok: "已儲存" };
  }
  const id = Number(rawId);
  if (!Number.isInteger(id)) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  const existing = await getClient(db, user.id, id);
  if (!existing) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  const parsed = carFromForm(formData, clientToRow(existing));
  if (!parsed.ok) return { error: parsed.error };
  const saved = await updateClient(db, user.id, id, parsed.value);
  if (!saved) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  revalidateClients();
  return { ok: "已儲存" };
}

export async function renewLine(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const kind = String(formData.get("kind") ?? "");
  const years = Number(formData.get("years"));
  if (!Number.isInteger(id)) return { error: "找不到這筆客戶" };
  const db = await getDb();
  const existing = await getClient(db, user.id, id);
  if (!existing) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  const next = applyLineRenewal(clientToRow(existing), kind, years);
  if (isCarError(next)) return { error: next.error };
  const parsed = carFromForm(renewalForm(next), clientToRow(existing));
  if (!parsed.ok) return { error: parsed.error };
  const saved = await updateClient(db, user.id, id, {
    ...parsed.value,
    ctRenewedAt: next.ct_renewed_at,
    ctPrevDate: next.ct_prev_date,
    voRenewedAt: next.vo_renewed_at,
    voPrevDate: next.vo_prev_date,
  });
  if (!saved) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  revalidateClients();
  return { ok: kind === "ct" ? `強制險已續保 ${years} 年` : "任意險已續保 1 年" };
}

export async function undoRenew(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  const kind = String(formData.get("kind") ?? "");
  if (!Number.isInteger(id)) return { error: "找不到這筆客戶" };
  const db = await getDb();
  const existing = await getClient(db, user.id, id);
  if (!existing) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  const next = undoLineRenewal(clientToRow(existing), kind);
  if (isCarError(next)) return { error: next.error };
  const parsed = carFromForm(renewalForm(next), clientToRow(existing));
  if (!parsed.ok) return { error: parsed.error };
  const saved = await updateClient(db, user.id, id, {
    ...parsed.value,
    ctRenewedAt: next.ct_renewed_at,
    ctPrevDate: next.ct_prev_date,
    voRenewedAt: next.vo_renewed_at,
    voPrevDate: next.vo_prev_date,
  });
  if (!saved) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  revalidateClients();
  return { ok: kind === "ct" ? "已取消強制險續保" : "已取消任意險續保" };
}

function renewalForm(row: { name: string; plate: string; car_type: string | null; ct_date: string | null; vo_date: string | null; note: string | null }) {
  const form = new FormData();
  form.set("name", row.name);
  form.set("plate", row.plate);
  form.set("car_type", row.car_type || "");
  form.set("ct_date", row.ct_date || "");
  form.set("vo_date", row.vo_date || "");
  form.set("note", row.note || "");
  return form;
}

export async function saveReviewedCars(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const raw = String(formData.get("rows") ?? "");
  if (raw.length > 1_000_000) return { error: "資料太大" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "資料格式不正確" };
  }
  if (!Array.isArray(parsed)) return { error: "資料格式不正確" };
  const rows: IntakeSaveRow[] = parsed.map((item) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return {
      name: String(row.name ?? ""),
      plate: String(row.plate ?? ""),
      car_type: String(row.car_type ?? ""),
      ct_date: String(row.ct_date ?? ""),
      vo_date: String(row.vo_date ?? ""),
    };
  });
  try {
    const result = await saveIntakeRows(await getDb(), user.id, rows);
    if ("error" in result) return { error: result.error };
    revalidateClients();
    return { ok: `已儲存 ${result.created} 筆，更新 ${result.updated} 筆` };
  } catch (error) {
    unstable_rethrow(error);
    return { error: error instanceof Error ? error.message : "沒有儲存" };
  }
}

export async function removeClient(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  await deleteClient(await getDb(), user.id, id);
  revalidateClients();
  redirect("/clients?deleted=1");
}

export async function saveClaim(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = claimFromForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const db = await getDb();
  if (parsed.value.clientId != null && !(await getClient(db, user.id, parsed.value.clientId))) {
    return { error: "找不到這位客戶，或你沒有權限關聯。" };
  }
  const rawId = String(formData.get("id") ?? "");
  if (!rawId) {
    const id = await insertClaim(db, user.id, parsed.value);
    if (id == null) return { error: "找不到這位客戶，或你沒有權限關聯。" };
    revalidateClaims();
    return { ok: "已儲存" };
  }
  const id = Number(rawId);
  if (!Number.isInteger(id)) return { error: "找不到這筆理賠，或你沒有權限修改。" };
  const saved = await updateClaim(db, user.id, id, parsed.value);
  if (!saved) return { error: "找不到這筆理賠，或你沒有權限修改。" };
  revalidateClaims();
  return { ok: "已儲存" };
}

export async function removeClaim(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "找不到這筆理賠，或你沒有權限刪除。" };
  const removed = await deleteClaim(await getDb(), user.id, id);
  if (!removed) return { error: "找不到這筆理賠，或你沒有權限刪除。" };
  revalidateClaims();
  return { ok: "已刪除" };
}

export async function saveQuote(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = quoteFromForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const db = await getDb();
  if (parsed.value.clientId != null && !(await getClient(db, user.id, parsed.value.clientId))) {
    return { error: "找不到這位客戶，或你沒有權限關聯。" };
  }
  const rawId = String(formData.get("id") ?? "");
  if (!rawId) {
    const id = await insertQuote(db, user.id, parsed.value);
    if (id == null) return { error: "找不到這位客戶，或你沒有權限關聯。" };
    revalidateQuotes();
    return { ok: "已儲存" };
  }
  const id = Number(rawId);
  if (!Number.isInteger(id)) return { error: "找不到這筆報價單，或你沒有權限修改。" };
  const saved = await updateQuote(db, user.id, id, parsed.value);
  if (!saved) return { error: "找不到這筆報價單，或你沒有權限修改。" };
  revalidateQuotes();
  return { ok: "已儲存" };
}

export async function removeQuote(formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { error: "找不到這筆報價單，或你沒有權限刪除。" };
  const removed = await deleteQuote(await getDb(), user.id, id);
  if (!removed) return { error: "找不到這筆報價單，或你沒有權限刪除。" };
  revalidateQuotes();
  return { ok: "已刪除" };
}

export async function markPreliminaryApplied(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  await markClaimPreliminaryApplied(await getDb(), user.id, id);
  revalidateClaims();
}

export async function markRead(formData: FormData) {
  const user = await requireUser();
  const clientId = Number(formData.get("clientId"));
  const level = asLevel(String(formData.get("bucket") ?? ""));
  const db = await getDb();
  if (!level || !(await getClient(db, user.id, clientId))) return;
  await markReminderRead(db, user.id, clientId, level);
  revalidatePath("/");
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [clients, reads] = await Promise.all([listClients(db, user.id), readKeys(db, user.id)]);
  const pending = remindersFor(clients, reads, today)
    .filter((item) => !item.read)
    .map((item) => ({ clientId: item.client.id, bucket: item.level }));
  await markRemindersRead(db, user.id, pending);
  revalidatePath("/");
  revalidatePath("/", "layout");
}

export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const displayName = String(formData.get("displayName") ?? "");
  const error = validateDisplayName(displayName);
  if (error) return { fieldErrors: { displayName: error } };
  await updateDisplayName(await getDb(), user.id, displayName.trim());
  revalidatePath("/", "layout");
  return { ok: "已更新顯示名稱。" };
}

export async function savePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const db = await getDb();
  const found = await findUserByUsername(db, user.username);
  const currentOk = found
    ? passwordAccepted(current, found.passwordHash, process.env.PARTNER_INITIAL_PASSWORD)
    : false;
  if (!found || !currentOk) {
    return { fieldErrors: { current: "目前的密碼不正確。" } };
  }
  const passwordError = validateOwnPassword(next, user.role);
  if (passwordError) return { fieldErrors: { next: passwordError } };
  if (next !== confirm) return { fieldErrors: { confirm: "兩次輸入的新密碼不相同。" } };
  await updatePasswordHash(db, user.id, hashPassword(next));
  await deleteSessionsForUser(db, user.id);
  await createSession(user.id);
  return { ok: "密碼已更新。其他裝置上的登入已失效。" };
}

export async function createAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const username = String(formData.get("username") ?? "").trim();
  const displayName = String(formData.get("displayName") ?? "");
  const password = String(formData.get("password") ?? "");
  const role = validateRole(String(formData.get("role") ?? "agent"));
  const fieldErrors: FieldErrors = {};
  const usernameError = validateUsername(username);
  const nameError = validateDisplayName(displayName);
  const passwordError = validateManagedPassword(password);
  const canLogin = String(formData.get("canLogin") ?? "") === "yes";
  if (usernameError) fieldErrors.username = usernameError;
  if (nameError) fieldErrors.displayName = nameError;
  if (passwordError) fieldErrors.password = passwordError;
  if (!role) fieldErrors.role = "請選擇角色。";
  if (!role || Object.keys(fieldErrors).length > 0) return { fieldErrors };
  const db = await getDb();
  if (await findUserByUsername(db, username)) {
    return { fieldErrors: { username: "這個帳號已經有人使用。" } };
  }
  try {
    await insertUser(db, {
      username,
      passwordHash: role === "agent" ? hashPartnerPassword(password) : hashPassword(password),
      displayName: displayName.trim(),
      role,
      messageTemplate: DEFAULT_TEMPLATE,
      canLogin,
      jobRank: partnerByUsername(username)?.jobRank ?? null,
      district: partnerByUsername(username)?.district ?? null,
    });
  } catch (error) {
    unstable_rethrow(error);
    if (isUniqueViolation(error)) {
      return { fieldErrors: { username: "這個帳號已經有人使用。" } };
    }
    throw error;
  }
  revalidatePath("/admin/users");
  return { ok: `已建立 ${username} 的帳號。請把初始密碼另外傳給對方，並請對方登入後立刻更換。` };
}

export async function resetAccountPassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const password = String(formData.get("password") ?? "");
  const passwordError = validateManagedPassword(password);
  if (passwordError) return { error: passwordError };
  const db = await getDb();
  const target = await findUserById(db, id);
  if (!target) return { error: "找不到這個帳號。" };
  const passwordHash = target.role === "agent" ? hashPartnerPassword(password) : hashPassword(password);
  await updatePasswordHash(db, id, passwordHash);
  await deleteSessionsForUser(db, id);
  revalidatePath("/admin/users");
  return { ok: "已設定新密碼，對方需要重新登入。" };
}

export async function resetPartnerInitialPassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const initialPassword = process.env.PARTNER_INITIAL_PASSWORD;
  const db = await getDb();
  const target = await findUserById(db, id);
  if (!target) return { error: "找不到這個帳號。" };
  const blocked = partnerInitialResetError({ role: target.role, initialPassword });
  if (blocked || !initialPassword) {
    return { error: blocked ?? "尚未設定共用初始密碼，無法重設。請改為設定一組新密碼。" };
  }
  await updatePasswordHash(db, id, hashPartnerPassword(initialPassword));
  await deleteSessionsForUser(db, id);
  revalidatePath("/admin/users");
  return { ok: "已重設為初始密碼，對方需要重新登入。" };
}

export async function setAccountRole(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const role = validateRole(String(formData.get("role") ?? ""));
  if (!role) return;
  if (id === admin.id && role !== "admin") {
    redirect("/admin/users?error=" + encodeURIComponent("不能取消自己的管理員權限。"));
  }
  const db = await getDb();
  const target = await findUserById(db, id);
  if (!target) redirect("/admin/users");
  if (target.role === "admin" && role !== "admin" && (await countAdmins(db)) <= 1) {
    redirect("/admin/users?error=" + encodeURIComponent("至少要保留一位管理員。"));
  }
  await updateRole(db, id, role);
  revalidatePath("/admin/users");
}

export async function setAccountOrg(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const rankRaw = String(formData.get("jobRank") ?? "");
  if (rankRaw && !isJobRank(rankRaw)) {
    redirect("/admin/users?error=" + encodeURIComponent("請選擇 DM、SP、UM 或 CA。"));
  }
  const district = parseDistrict(String(formData.get("district") ?? ""));
  if (!district.ok) {
    redirect("/admin/users?error=" + encodeURIComponent(district.error));
  }
  const db = await getDb();
  if (!(await findUserById(db, id))) redirect("/admin/users");
  await updateOrg(db, id, parseJobRank(rankRaw), district.district);
  revalidatePath("/admin/users");
  revalidatePath("/team");
  redirect("/admin/users?notice=" + encodeURIComponent("已更新職級與區。之後不會再用組織表覆蓋這筆設定。"));
}

export async function setAccountLogin(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const nextCanLogin = String(formData.get("canLogin") ?? "") === "yes";
  const db = await getDb();
  const target = await findUserById(db, id);
  if (!target) redirect("/admin/users");
  const blocked = loginToggleBlock({
    actorId: admin.id,
    targetId: target.id,
    targetRole: target.role,
    targetCanLogin: target.canLogin,
    nextCanLogin,
    enabledAdminCount: await countEnabledAdmins(db),
  });
  if (blocked) {
    redirect("/admin/users?error=" + encodeURIComponent(blocked));
  }
  await updateCanLogin(db, id, nextCanLogin);
  if (!nextCanLogin) await deleteSessionsForUser(db, id);
  revalidatePath("/admin/users");
  redirect(
    "/admin/users?notice=" +
      encodeURIComponent(nextCanLogin ? "已開放登入。" : "已停用登入。對方目前的登入已失效。"),
  );
}

export async function removeAccount(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const confirmClients = String(formData.get("confirmClients") ?? "") === "yes";
  const db = await getDb();
  const target = await findUserById(db, id);
  if (!target) redirect("/admin/users");
  const clientCount = await countClients(db, id);
  const blocked = accountDeleteBlock({
    actorId: admin.id,
    targetId: target.id,
    targetRole: target.role,
    adminCount: await countAdmins(db),
    clientCount,
    confirmClients,
  });
  if (blocked) {
    redirect("/admin/users?error=" + encodeURIComponent(blocked));
  }
  await deleteUser(db, id);
  revalidatePath("/admin/users");
  const notice =
    clientCount > 0
      ? "已刪除帳號，以及該帳號的客戶資料、理賠紀錄與登入工作階段。"
      : "已刪除帳號、理賠紀錄與登入工作階段。此帳號沒有客戶資料。";
  redirect("/admin/users?notice=" + encodeURIComponent(notice));
}
