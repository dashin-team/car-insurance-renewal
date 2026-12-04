import { scrubCarText } from "@/lib/car-intake";
import { taipeiCalendarDate } from "@/lib/claims";
import type { QuoteInput, QuoteRecord } from "@/lib/types";

export const QUOTE_STATUSES = ["待報價", "已報價", "已成交", "未成交"] as const;

export const QUOTE_COVERAGES = [
  "強制險",
  "第三人責任險",
  "車體損失險",
  "竊盜損失險",
  "超額責任險",
  "駕駛人傷害險",
  "道路救援",
  "其他",
] as const;

export function isQuoteStatus(value: string): boolean {
  return (QUOTE_STATUSES as readonly string[]).includes(value);
}

export function quoteStatusClass(status: string): string {
  if (status === "已成交") return "renewed";
  if (status === "已報價") return "prep";
  if (status === "未成交") return "expired";
  return "priority";
}

function optionalDate(value: string): string | null | false {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  return taipeiCalendarDate(trimmed) === trimmed ? trimmed : false;
}

function optionalMonth(value: string): string | null | false {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed)) return false;
  const year = Number(trimmed.slice(0, 4));
  if (year < 1980 || year > 2100) return false;
  return trimmed;
}

export function formatYearMonth(value: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `${match[1]}/${match[2]}`;
}

/** 待報價 bookings whose 預約聯絡日期 is today or earlier in Asia/Taipei. */
export function dueQuoteCount(quotes: QuoteRecord[], today: string): number {
  return quotes.filter(
    (quote) => quote.status === "待報價" && quote.appointmentDate != null && quote.appointmentDate <= today,
  ).length;
}

export function parseQuoteFields(raw: {
  customerName: string;
  phone: string;
  plate: string;
  carType: string;
  manufactureYm: string;
  ctDate: string;
  voDate: string;
  coverages: string[];
  appointmentDate: string;
  status: string;
  note: string;
  clientId: string;
}): { ok: true; value: QuoteInput } | { ok: false; error: string } {
  const customerName = scrubCarText(raw.customerName);
  if (!customerName || customerName.length > 40) return { ok: false, error: "客戶姓名需為 1–40 個字。" };
  const phone = raw.phone.trim();
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (!/^[\d\s+().#-]{6,30}$/.test(phone) || digits.length < 6 || digits.length > 20) {
      return { ok: false, error: "聯絡電話請填數字，可含空格或連字號。" };
    }
  }
  const plate = scrubCarText(raw.plate).toUpperCase();
  if (plate.length > 20) return { ok: false, error: "車牌號碼請在 20 字以內。" };
  const carType = scrubCarText(raw.carType);
  if (carType.length > 40) return { ok: false, error: "車種請在 40 字以內。" };
  const manufactureYm = optionalMonth(raw.manufactureYm);
  if (manufactureYm === false) return { ok: false, error: "出廠年月請選擇年月。" };
  const ctDate = optionalDate(raw.ctDate);
  if (ctDate === false) return { ok: false, error: "強制險到期日不正確。" };
  const voDate = optionalDate(raw.voDate);
  if (voDate === false) return { ok: false, error: "任意險到期日不正確。" };
  const allowed = new Set<string>(QUOTE_COVERAGES);
  const coverages: string[] = [];
  for (const item of raw.coverages) {
    const label = item.trim();
    if (!label) continue;
    if (!allowed.has(label) || coverages.includes(label)) return { ok: false, error: "請選擇列出的報價項目。" };
    coverages.push(label);
  }
  const appointmentDate = optionalDate(raw.appointmentDate);
  if (appointmentDate === false) return { ok: false, error: "預約聯絡日期不正確。" };
  const status = raw.status.trim() || "待報價";
  if (!isQuoteStatus(status)) return { ok: false, error: "請選擇狀態。" };
  const note = scrubCarText(raw.note);
  if (note.length > 2000) return { ok: false, error: "備註請在 2000 字以內。" };
  const clientRaw = raw.clientId.trim();
  let clientId: number | null = null;
  if (clientRaw) {
    const id = Number(clientRaw);
    if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "找不到這位客戶，或你沒有權限關聯。" };
    clientId = id;
  }
  return {
    ok: true,
    value: {
      customerName,
      phone,
      plate,
      carType,
      manufactureYm: manufactureYm ?? "",
      ctDate,
      voDate,
      coverages,
      appointmentDate,
      status,
      note,
      clientId,
    },
  };
}
