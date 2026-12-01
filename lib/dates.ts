import type { Bucket, ReminderLevel } from "@/lib/constants";

export function taipeiToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function taipeiHour(now = new Date()): number {
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    hour: "numeric",
    hourCycle: "h23",
  }).format(now);
  return Number(hour);
}

export function greeting(now = new Date()): string {
  const hour = taipeiHour(now);
  if (hour < 11) return "早安";
  if (hour < 18) return "午安";
  return "晚安";
}

export function daysUntil(end: string, today: string): number {
  const a = Date.parse(`${end}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  return Math.round((a - b) / 86_400_000);
}

export function bucketOf(days: number): Bucket {
  if (days < 0) return "expired";
  if (days <= 30) return "d30";
  if (days <= 60) return "d60";
  if (days <= 90) return "d90";
  return "later";
}

export function reminderLevel(days: number): ReminderLevel | null {
  if (days < 0) return "expired";
  if (days <= 7) return "d7";
  if (days <= 30) return "d30";
  if (days <= 60) return "d60";
  return null;
}

export function daysLabel(days: number): string {
  if (days < 0) return `已逾期 ${-days} 天`;
  if (days === 0) return "今天到期";
  return `${days} 天後到期`;
}

export function isIsoDate(value: string): boolean {
  return parseFlexibleDate(value) === value;
}

export function parseFlexibleDate(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  const roc = raw.match(/^民國?\s*(\d{2,3})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?$/);
  if (roc) {
    return ymd(Number(roc[1]) + 1911, Number(roc[2]), Number(roc[3]));
  }

  const parts = raw
    .replace(/[./／．]/g, "-")
    .replace(/－/g, "-")
    .split("-")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length !== 3) return null;
  let year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (![year, month, day].every(Number.isInteger)) return null;
  if (year < 1911) year += 1911;
  return ymd(year, month, day);
}

function ymd(year: number, month: number, day: number): string | null {
  if (year < 1912 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatLongDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

export function formatSlashDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  const roc = Number(year) - 1911;
  return `${year}/${month}/${day}（民國${roc}年）`;
}

export function formatMonthLabel(month: string): string {
  const [year, m] = month.split("-");
  return `${year}年${Number(m)}月`;
}

export function formatTaipeiDateTime(iso: string): string {
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

/** Asia/Taipei clock time for a login, such as 2026/12/2 00:23. */
export function formatTaipeiLogin(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  const hour = part("hour") === "24" ? "00" : part("hour");
  return `${part("year")}/${part("month")}/${part("day")} ${hour}:${part("minute")}`;
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}
