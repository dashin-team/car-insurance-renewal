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

function taipeiParts(value: string): { year: string; month: string; day: string; hour: string; minute: string } | null {
  const trimmed = value.trim();
  const naive = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (naive) {
    const year = Number(naive[1]);
    const month = Number(naive[2]);
    const day = Number(naive[3]);
    const hour = Number(naive[4]);
    const minute = Number(naive[5]);
    if (!isRealDate(year, month, day) || hour > 23 || minute > 59) return null;
    return { year: naive[1], month: naive[2], day: naive[3], hour: naive[4], minute: naive[5] };
  }
  const zoned = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(trimmed);
  if (!zoned || Number.isNaN(new Date(trimmed).getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(trimmed));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  const hour = part("hour") === "24" ? "00" : part("hour");
  if (!part("year")) return null;
  return { year: part("year"), month: part("month"), day: part("day"), hour, minute: part("minute") };
}

/** Store accidents as Taipei local time with an explicit offset. */
export function canonicalizeAccidentAt(value: string): string | null {
  const parts = taipeiParts(value);
  if (!parts) return null;
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00${TAIPEI_OFFSET}`;
}

export function accidentFieldValue(value: string): string {
  const parts = taipeiParts(value);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function formatAccident(value: string): string {
  const parts = taipeiParts(value);
  if (!parts) return value;
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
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
  const accidentAt = canonicalizeAccidentAt(raw.accidentAt);
  if (!accidentAt) return { ok: false, error: "請填車禍時間。" };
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
