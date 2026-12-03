import { scrubCarText } from "@/lib/car-intake";
import { taipeiToday } from "@/lib/dates";
import type { ClaimInput, ClaimRecord } from "@/lib/types";

export const CLAIM_STATUSES = ["處理中", "待補件", "已送件", "已結案"] as const;

export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

const TAIPEI_OFFSET = "+08:00";

export function isClaimStatus(value: string): value is ClaimStatus {
  return (CLAIM_STATUSES as readonly string[]).includes(value);
}

function isRealDate(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Move a calendar date by whole months. Days that do not exist clamp to the month's last day. */
export function addCalendarMonths(isoDateValue: string, months: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDateValue);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isRealDate(year, month, day) || !Number.isInteger(months)) return null;
  const index = month - 1 + months;
  const targetYear = year + Math.floor(index / 12);
  const targetMonth = ((index % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return isoDate(targetYear, targetMonth + 1, Math.min(day, lastDay));
}

/**
 * Calendar date of an accident in Asia/Taipei.
 * A value without a zone is Taipei local time. A zoned timestamp is converted.
 */
export function taipeiCalendarDate(value: string): string | null {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split("-").map(Number);
    return isRealDate(year, month, day) ? trimmed : null;
  }
  const naive = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (naive) {
    return taipeiCalendarDate(`${naive[1]}T${naive[2]}:${naive[3]}:${naive[4] ?? "00"}${TAIPEI_OFFSET}`);
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return taipeiToday(date);
}

/** Store a new or edited accident as a Taipei calendar date, without a time of day. */
export function canonicalizeAccidentDate(value: string): string | null {
  return taipeiCalendarDate(value);
}

export function accidentFieldValue(value: string): string {
  return taipeiCalendarDate(value) ?? "";
}

export function formatAccident(value: string): string {
  const date = taipeiCalendarDate(value);
  if (!date) return value;
  const [year, month, day] = date.split("-");
  return `${year}/${month}/${day}`;
}

export function claimStatusClass(status: string): string {
  if (status === "已結案") return "renewed";
  if (status === "已送件") return "prep";
  if (status === "待補件") return "priority";
  return "contact";
}

/** Cases still being handled. Closed cases stay on the full list. */
export function openClaimCases(claims: ClaimRecord[]): ClaimRecord[] {
  return claims
    .filter((claim) => claim.status !== "已結案")
    .sort((left, right) => right.accidentAt.localeCompare(left.accidentAt) || right.id - left.id);
}

/** The first Taipei date on which a full calendar month has passed since the accident. */
export function preliminaryDueDate(accidentAt: string): string | null {
  const date = taipeiCalendarDate(accidentAt);
  if (!date) return null;
  return addCalendarMonths(date, 1);
}

export function preliminaryEligible(accidentAt: string, today: string): boolean {
  const due = preliminaryDueDate(accidentAt);
  if (!due || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  return today >= due;
}

export function openPreliminaryNotices(claims: ClaimRecord[], today: string): ClaimRecord[] {
  return claims
    .filter((claim) => !claim.preliminaryAppliedAt && preliminaryEligible(claim.accidentAt, today))
    .sort((left, right) => left.accidentAt.localeCompare(right.accidentAt) || left.id - right.id);
}

export function parseClaimFields(raw: {
  accidentPerson: string;
  accidentAt: string;
  adjusterName: string;
  adjusterPhone: string;
  status: string;
  progress: string;
  clientId: string;
}): { ok: true; value: ClaimInput } | { ok: false; error: string } {
  const accidentPerson = scrubCarText(raw.accidentPerson);
  if (!accidentPerson || accidentPerson.length > 40) return { ok: false, error: "事故者需為 1–40 個字。" };
  const accidentAt = canonicalizeAccidentDate(raw.accidentAt);
  if (!accidentAt) return { ok: false, error: "請填車禍日期。" };
  const adjusterName = scrubCarText(raw.adjusterName);
  if (adjusterName.length > 40) return { ok: false, error: "理賠人員需在 40 個字以內。" };
  const adjusterPhone = raw.adjusterPhone.trim();
  if (adjusterPhone) {
    const digits = adjusterPhone.replace(/\D/g, "");
    if (!/^[\d\s+().#-]{6,30}$/.test(adjusterPhone) || digits.length < 6 || digits.length > 20) {
      return { ok: false, error: "理賠人員電話請填數字，可含空格或連字號。" };
    }
  }
  const status = raw.status.trim() || "處理中";
  if (!isClaimStatus(status)) return { ok: false, error: "請選擇進度。" };
  const progress = scrubCarText(raw.progress);
  if (progress.length > 2000) return { ok: false, error: "備註請在 2000 字以內。" };
  const clientRaw = raw.clientId.trim();
  let clientId: number | null = null;
  if (clientRaw) {
    const id = Number(clientRaw);
    if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "找不到這位客戶，或你沒有權限關聯。" };
    clientId = id;
  }
  return {
    ok: true,
    value: { accidentPerson, accidentAt, adjusterName, adjusterPhone, status, progress, clientId },
  };
}
