export const SESSION_COOKIE = "nanen_session";
export const SESSION_DAYS = 14;

export const INSURERS = [
  "富邦產險",
  "國泰產險",
  "新安東京海上",
  "明台產險",
  "旺旺友聯",
  "泰安產險",
  "新光產險",
  "華南產險",
  "第一產險",
  "兆豐產險",
  "和泰產險",
  "台灣產物",
] as const;

export type Bucket = "expired" | "d30" | "d60" | "d90" | "later";
export type ReminderLevel = "expired" | "d7" | "d30" | "d60";
export type Role = "admin" | "agent";

export const BUCKETS: Bucket[] = ["expired", "d30", "d60", "d90", "later"];

export const BUCKET_META: Record<
  Bucket,
  { label: string; range: string; bar: string; badge: string; wash: string }
> = {
  expired: {
    label: "已到期",
    range: "保期已過",
    bar: "bg-[#9f2d2d]",
    badge: "bg-[#f8e6e4] text-[#8d2424]",
    wash: "bg-[#fbf4f2]",
  },
  d30: {
    label: "30 天內",
    range: "今天起 30 天",
    bar: "bg-[#c2410c]",
    badge: "bg-[#ffedd5] text-[#9a3412]",
    wash: "bg-[#fff7f0]",
  },
  d60: {
    label: "60 天內",
    range: "31–60 天",
    bar: "bg-[#a16207]",
    badge: "bg-[#f8efd4] text-[#854d0e]",
    wash: "bg-[#fbf8f0]",
  },
  d90: {
    label: "90 天內",
    range: "61–90 天",
    bar: "bg-[#0f6e6b]",
    badge: "bg-[#e4f3f2] text-[#0f5c59]",
    wash: "bg-[#f3faf9]",
  },
  later: {
    label: "90 天後",
    range: "尚未接近",
    bar: "bg-[#8a8478]",
    badge: "bg-[#f0ece4] text-[#5c574f]",
    wash: "bg-white",
  },
};

export const REMINDER_META: Record<
  ReminderLevel,
  { label: string; detail: string }
> = {
  expired: { label: "已到期", detail: "保障可能已中斷，請盡快聯繫" },
  d7: { label: "7 天內到期", detail: "本週內到期" },
  d30: { label: "30 天內到期", detail: "適合這個月完成續保" },
  d60: { label: "60 天內到期", detail: "可以開始預告續保" },
};
