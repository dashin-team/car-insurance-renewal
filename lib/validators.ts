import type { Role } from "@/lib/constants";
import { parseClaimFields } from "@/lib/claims";
import { parseQuoteFields } from "@/lib/quotes";
import { samePasswordLetters } from "@/lib/passwords";
import { carWriteFields, isCarError, type CarRow } from "@/lib/car-renewals";
import { scrubCarText } from "@/lib/car-intake";
import { inputFromWrite } from "@/lib/data";
import type { ClaimInput, ClientInput, QuoteInput } from "@/lib/types";

const USERNAME = /^[A-Za-z0-9._-]{3,32}$/;

export function validateUsername(username: string): string | null {
  if (!USERNAME.test(username)) {
    return "帳號需為 3–32 碼，只能使用英數、點、底線或減號。";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8 || password.length > 72) {
    return "密碼需為 8–72 個字元。";
  }
  return null;
}

/**
 * Passwords an admin assigns (new person or reset).
 * Length 8–72, or the PARTNER_INITIAL_PASSWORD value when that is shorter.
 * ASCII letters in that short value may differ in case. Digits must match.
 */
export function validateManagedPassword(
  password: string,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  if (password.length >= 8 && password.length <= 72) return null;
  const initial = env.PARTNER_INITIAL_PASSWORD;
  if (initial && samePasswordLetters(password, initial) && password.length >= 1 && password.length <= 72) {
    return null;
  }
  if (password.length > 72) return "密碼需為 8–72 個字元。";
  return "密碼需為 8–72 個字元。短於 8 個字元時，只能使用環境變數 PARTNER_INITIAL_PASSWORD 的值，英文字母不分大小寫。";
}

/**
 * A person changing their own password.
 * Partners stay at 8–72. Admins may use 1–72 so a shorter admin password can be replaced here.
 */
export function validateOwnPassword(password: string, role: Role): string | null {
  if (role === "admin") {
    if (password.length < 1 || password.length > 72) return "密碼需為 1–72 個字元。";
    return null;
  }
  return validatePassword(password);
}

export function validateDisplayName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 40) return "顯示名稱需為 1–40 個字。";
  return null;
}

export function validateRole(role: string): Role | null {
  if (role === "admin" || role === "agent") return role;
  return null;
}

export function quoteFromForm(
  formData: FormData,
): { ok: true; value: QuoteInput } | { ok: false; error: string } {
  return parseQuoteFields({
    customerName: String(formData.get("customerName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    plate: String(formData.get("plate") ?? ""),
    carType: String(formData.get("carType") ?? ""),
    manufactureYm: String(formData.get("manufactureYm") ?? ""),
    ctDate: String(formData.get("ctDate") ?? ""),
    voDate: String(formData.get("voDate") ?? ""),
    coverages: formData.getAll("coverages").map((value) => String(value)),
    appointmentDate: String(formData.get("appointmentDate") ?? ""),
    status: String(formData.get("status") ?? ""),
    note: String(formData.get("note") ?? ""),
    clientId: String(formData.get("clientId") ?? ""),
  });
}

export function claimFromForm(
  formData: FormData,
): { ok: true; value: ClaimInput } | { ok: false; error: string } {
  return parseClaimFields({
    accidentPerson: String(formData.get("accidentPerson") ?? ""),
    accidentAt: String(formData.get("accidentAt") ?? ""),
    adjusterName: String(formData.get("adjusterName") ?? ""),
    adjusterPhone: String(formData.get("adjusterPhone") ?? ""),
    status: String(formData.get("status") ?? ""),
    progress: String(formData.get("progress") ?? ""),
    clientId: String(formData.get("clientId") ?? ""),
  });
}

export function carFromForm(
  formData: FormData,
  existing: CarRow | null,
): { ok: true; value: ClientInput } | { ok: false; error: string } {
  const written = carWriteFields(
    {
      name: scrubCarText(formData.get("name")),
      plate: scrubCarText(formData.get("plate")),
      car_type: scrubCarText(formData.get("car_type")),
      ct_date: String(formData.get("ct_date") ?? ""),
      vo_date: String(formData.get("vo_date") ?? ""),
      note: scrubCarText(formData.get("note")),
    },
    existing,
  );
  if (isCarError(written)) return { ok: false, error: written.error };
  return { ok: true, value: inputFromWrite(written.fields, existing) };
}
