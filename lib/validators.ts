import type { ClientInput, FieldErrors } from "@/lib/types";
import type { Role } from "@/lib/constants";
import { parseFlexibleDate } from "@/lib/dates";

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
 * Length 8–72, or the exact PARTNER_INITIAL_PASSWORD value when that is shorter.
 */
export function validateManagedPassword(
  password: string,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  if (password.length >= 8 && password.length <= 72) return null;
  const initial = env.PARTNER_INITIAL_PASSWORD;
  if (initial && password === initial && password.length >= 1 && password.length <= 72) return null;
  if (password.length > 72) return "密碼需為 8–72 個字元。";
  return "密碼需為 8–72 個字元。短於 8 個字元時，只能使用環境變數 PARTNER_INITIAL_PASSWORD 的值。";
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

export function normalizePlate(plate: string): string {
  return plate.replace(/\s+/g, "").toUpperCase();
}

export function validateClient(input: {
  name: string;
  contact: string;
  plate: string;
  carModel: string;
  insurer: string;
  policyNumber: string;
  policyStart: string;
  policyEnd: string;
  coverageNotes: string;
  premium: string;
}): { ok: true; value: ClientInput } | { ok: false; fieldErrors: FieldErrors } {
  const fieldErrors: FieldErrors = {};
  const name = input.name.trim();
  const contact = input.contact.trim();
  const plate = normalizePlate(input.plate);
  const carModel = input.carModel.trim();
  const insurer = input.insurer.trim();
  const policyNumber = input.policyNumber.trim();
  const coverageNotes = input.coverageNotes.trim();
  const startRaw = input.policyStart.trim();
  const endRaw = input.policyEnd.trim();

  if (!name || name.length > 40) fieldErrors.name = "請填客戶姓名（40 字以內）。";
  if (contact.length > 80) fieldErrors.contact = "電話或 LINE 請在 80 字以內。";
  if (!/^[A-Z0-9\u4E00-\u9FFF-]{2,12}$/.test(plate)) {
    fieldErrors.plate = "請填車牌，2–12 碼，可含英數與減號。";
  }
  if (carModel.length > 60) fieldErrors.carModel = "車型請在 60 字以內。";
  if (insurer.length > 40) fieldErrors.insurer = "保險公司請在 40 字以內。";
  if (policyNumber.length > 40) fieldErrors.policyNumber = "保單號碼請在 40 字以內。";
  if (coverageNotes.length > 1000) fieldErrors.coverageNotes = "保障內容請在 1000 字以內。";

  const policyEnd = parseFlexibleDate(endRaw);
  if (!policyEnd) fieldErrors.policyEnd = "請填正確的到期日。";

  let policyStart: string | null = null;
  if (startRaw) {
    policyStart = parseFlexibleDate(startRaw);
    if (!policyStart) fieldErrors.policyStart = "起保日格式不正確。";
  }
  if (policyStart && policyEnd && policyStart > policyEnd) {
    fieldErrors.policyStart = "起保日不能晚於到期日。";
  }

  let premium: number | null = null;
  const premiumRaw = input.premium.trim().replace(/[,\s元]/g, "").replace(/^NT\$?/i, "");
  if (premiumRaw) {
    const value = Number(premiumRaw);
    if (!Number.isFinite(value) || value < 0 || value > 100_000_000) {
      fieldErrors.premium = "保費請填 0 以上的金額。";
    } else {
      premium = Math.round(value);
    }
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    value: {
      name,
      contact,
      plate,
      carModel,
      insurer,
      policyNumber,
      policyStart,
      policyEnd: policyEnd!,
      coverageNotes,
      premium,
    },
  };
}

export function clientFromForm(formData: FormData) {
  return validateClient({
    name: String(formData.get("name") ?? ""),
    contact: String(formData.get("contact") ?? ""),
    plate: String(formData.get("plate") ?? ""),
    carModel: String(formData.get("carModel") ?? ""),
    insurer: String(formData.get("insurer") ?? ""),
    policyNumber: String(formData.get("policyNumber") ?? ""),
    policyStart: String(formData.get("policyStart") ?? ""),
    policyEnd: String(formData.get("policyEnd") ?? ""),
    coverageNotes: String(formData.get("coverageNotes") ?? ""),
    premium: String(formData.get("premium") ?? ""),
  });
}
