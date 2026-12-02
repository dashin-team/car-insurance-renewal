"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import type { ReminderLevel } from "@/lib/constants";
import { parseClientCsv } from "@/lib/csv";
import { accountDeleteBlock, loginFailure, loginToggleBlock } from "@/lib/account-policy";
import { isJobRank, parseDistrict, parseJobRank } from "@/lib/org";
import { partnerByUsername } from "@/lib/partners";
import {
  countAdmins,
  countClients,
  countEnabledAdmins,
  deleteClient,
  deleteSessionsForUser,
  deleteUser,
  findUserById,
  findUserByUsername,
  getClient,
  insertClient,
  insertClients,
  insertUser,
  listClients,
  markReminderRead,
  markRemindersRead,
  readKeys,
  recordLogin,
  remindersFor,
  updateCanLogin,
  updateClient,
  updateDisplayName,
  updateOrg,
  updatePasswordHash,
  updateRole,
  updateTemplate,
} from "@/lib/data";
import { daysUntil, taipeiToday } from "@/lib/dates";
import { getDb, isUniqueViolation } from "@/lib/db";
import { renewalMessage } from "@/lib/messages";
import { DUMMY_PASSWORD_HASH, hashPassword, passwordAccepted } from "@/lib/passwords";
import { DEFAULT_TEMPLATE } from "@/lib/template";
import type { FieldErrors, FormState } from "@/lib/types";
import {
  clientFromForm,
  validateDisplayName,
  validateManagedPassword,
  validateOwnPassword,
  validatePassword,
  validateRole,
  validateUsername,
} from "@/lib/validators";
import { clearSession, createSession, requireAdmin, requireUser, signupAllowed } from "@/lib/auth";

function revalidateClients() {
  revalidatePath("/");
  revalidatePath("/clients");
  revalidatePath("/reminders");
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
  const failure = loginFailure({
    found: Boolean(found),
    typed: password,
    storedHash: found?.passwordHash ?? DUMMY_PASSWORD_HASH,
    canLogin: found?.canLogin ?? false,
    initialPassword: process.env.PARTNER_INITIAL_PASSWORD,
  });
  if (failure || !found) return { error: failure ?? "帳號或密碼不正確。", username };
  await recordLogin(db, found.id, found.username);
  await createSession(found.id);
  redirect("/");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!signupAllowed()) {
    return { error: "目前未開放自行註冊，請聯絡管理員建立帳號。" };
  }
  const username = String(formData.get("username") ?? "").trim();
  const displayName = String(formData.get("displayName") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const fieldErrors: FieldErrors = {};
  const usernameError = validateUsername(username);
  const nameError = validateDisplayName(displayName);
  const passwordError = validatePassword(password);
  if (usernameError) fieldErrors.username = usernameError;
  if (nameError) fieldErrors.displayName = nameError;
  if (passwordError) fieldErrors.password = passwordError;
  if (password !== confirm) fieldErrors.confirm = "兩次輸入的密碼不相同。";
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };
  const db = await getDb();
  if (await findUserByUsername(db, username)) {
    return { fieldErrors: { username: "這個帳號已經有人使用。" } };
  }

  try {
    const id = await insertUser(db, {
      username,
      passwordHash: hashPassword(password),
      displayName: displayName.trim(),
      role: "agent",
      messageTemplate: DEFAULT_TEMPLATE,
    });
    await createSession(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isUniqueViolation(error)) {
      return { fieldErrors: { username: "這個帳號已經有人使用。" } };
    }
    throw error;
  }
  redirect("/");
}

export async function saveClient(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = clientFromForm(formData);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };
  const rawId = String(formData.get("id") ?? "");
  const db = await getDb();
  if (!rawId) {
    const id = await insertClient(db, user.id, parsed.value);
    revalidateClients();
    redirect(`/clients/${id}`);
  }
  const id = Number(rawId);
  const saved = await updateClient(db, user.id, id, parsed.value);
  if (!saved) return { error: "找不到這筆客戶，或你沒有權限修改。" };
  revalidateClients();
  redirect(`/clients/${id}`);
}

export async function removeClient(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  await deleteClient(await getDb(), user.id, id);
  revalidateClients();
  redirect("/clients");
}

export async function importClients(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "請選擇 CSV 檔。" };
  if (file.size > 1_000_000) return { error: "檔案請小於 1 MB。" };
  const parsed = parseClientCsv(await file.text());
  if (parsed.rows.length > 2000) return { error: "一次最多匯入 2000 筆。" };
  const imported = await insertClients(await getDb(), user.id, parsed.rows);
  revalidateClients();
  const skipped = parsed.errors.slice(0, 20);
  const hidden = parsed.errors.length - skipped.length;
  if (hidden > 0) {
    skipped.push({ line: 0, message: `另外還有 ${hidden} 列沒有匯入。` });
  }
  if (imported === 0) {
    return { error: "沒有匯入任何客戶。", skipped };
  }
  return {
    ok: skipped.length
      ? `已匯入 ${imported} 筆，部分列已略過。`
      : `已匯入 ${imported} 筆。`,
    imported,
    skipped,
  };
}

export async function markRead(formData: FormData) {
  const user = await requireUser();
  const clientId = Number(formData.get("clientId"));
  const level = asLevel(String(formData.get("bucket") ?? ""));
  const db = await getDb();
  if (!level || !(await getClient(db, user.id, clientId))) return;
  await markReminderRead(db, user.id, clientId, level);
  revalidatePath("/reminders");
  revalidatePath("/");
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
  revalidatePath("/reminders");
}

export async function sendReminderHook(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const client = await getClient(await getDb(), user.id, Number(formData.get("clientId")));
  if (!client) return { error: "找不到這位客戶。" };
  const url = process.env.REMINDER_WEBHOOK_URL;
  if (!url) {
    return {
      error: "尚未設定外部提醒。站內提醒不受影響。部署時可設定環境變數 REMINDER_WEBHOOK_URL。",
    };
  }
  const today = taipeiToday();
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        event: "renewal_reminder",
        agent: { username: user.username, displayName: user.displayName },
        client: {
          id: client.id,
          name: client.name,
          plate: client.plate,
          policyEnd: client.policyEnd,
          contact: client.contact,
          insurer: client.insurer,
        },
        daysLeft: daysUntil(client.policyEnd, today),
        message: renewalMessage(user, client, today),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { error: `外部提醒沒有成功（HTTP ${response.status}）。` };
  } catch {
    return { error: "外部提醒連線失敗，站內提醒仍保留。" };
  }
  return { ok: "已送出外部提醒。" };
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

export async function saveTemplate(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const template = String(formData.get("template") ?? "");
  if (template.trim().length < 1 || template.length > 2000) {
    return { error: "範本需為 1–2000 字。" };
  }
  await updateTemplate(await getDb(), user.id, template);
  revalidatePath("/", "layout");
  return { ok: "已儲存續保訊息範本。" };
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
      passwordHash: hashPassword(password),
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
  if (!(await findUserById(db, id))) return { error: "找不到這個帳號。" };
  await updatePasswordHash(db, id, hashPassword(password));
  await deleteSessionsForUser(db, id);
  revalidatePath("/admin/users");
  return { ok: "已重設密碼，對方需要重新登入。" };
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
      ? "已刪除帳號，以及該帳號的客戶資料與登入工作階段。"
      : "已刪除帳號與登入工作階段。此帳號沒有客戶資料。";
  redirect("/admin/users?notice=" + encodeURIComponent(notice));
}
