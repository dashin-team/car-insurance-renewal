import type { Role } from "@/lib/constants";
import { passwordAccepted } from "@/lib/passwords";

export function loginDenial(input: {
  found: boolean;
  passwordOk: boolean;
  canLogin: boolean;
}): string | null {
  if (!input.found || !input.passwordOk) return "帳號或密碼不正確。";
  if (!input.canLogin) return "這個帳號已停用，目前無法登入。請聯絡管理員。";
  return null;
}

export function loginFailure(input: {
  found: boolean;
  typed: string;
  storedHash: string;
  canLogin: boolean;
  initialPassword: string | undefined;
}): string | null {
  const passwordOk = passwordAccepted(input.typed, input.storedHash, input.initialPassword);
  return loginDenial({
    found: input.found,
    passwordOk,
    canLogin: input.canLogin,
  });
}

export function accountDeleteBlock(input: {
  actorId: number;
  targetId: number;
  targetRole: Role;
  adminCount: number;
  clientCount: number;
  confirmClients: boolean;
}): string | null {
  if (input.actorId === input.targetId) return "不能刪除正在使用的帳號。";
  if (input.targetRole === "admin" && input.adminCount <= 1) return "至少要保留一位管理員。";
  if (input.clientCount > 0 && !input.confirmClients) {
    return "此帳號仍有客戶資料。請勾選確認，才會一併刪除該帳號的客戶；未確認就不會刪除。";
  }
  return null;
}

export function partnerInitialResetError(input: {
  role: Role;
  initialPassword: string | undefined;
}): string | null {
  if (input.role !== "agent") return "只能把夥伴的密碼重設為共用初始密碼。";
  const initial = input.initialPassword;
  if (!initial || initial.length < 1 || initial.length > 72) {
    return "尚未設定共用初始密碼，無法重設。請改為設定一組新密碼。";
  }
  return null;
}

export function loginToggleBlock(input: {
  actorId: number;
  targetId: number;
  targetRole: Role;
  targetCanLogin: boolean;
  nextCanLogin: boolean;
  enabledAdminCount: number;
}): string | null {
  if (input.nextCanLogin === input.targetCanLogin) return null;
  if (!input.nextCanLogin && input.actorId === input.targetId) return "不能停用自己的登入。";
  if (
    !input.nextCanLogin &&
    input.targetRole === "admin" &&
    input.targetCanLogin &&
    input.enabledAdminCount <= 1
  ) {
    return "至少要保留一位可以登入的管理員。";
  }
  return null;
}
