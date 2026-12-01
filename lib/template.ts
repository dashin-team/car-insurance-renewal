export const TEMPLATE_VARIABLES = [
  { token: "{{name}}", label: "客戶姓名" },
  { token: "{{agent}}", label: "你的名字" },
  { token: "{{plate}}", label: "車牌" },
  { token: "{{model}}", label: "車型" },
  { token: "{{expiry}}", label: "到期日" },
  { token: "{{days}}", label: "剩餘天數" },
  { token: "{{insurer}}", label: "保險公司" },
  { token: "{{policy}}", label: "保單號碼" },
  { token: "{{premium}}", label: "保費" },
  { token: "{{phone}}", label: "電話或 LINE" },
  { token: "{{coverage}}", label: "保障內容" },
] as const;

export const DEFAULT_TEMPLATE = `{{name}} 您好，我是富邦產險南恩通訊處的 {{agent}}。

提醒您，車牌 {{plate}}（{{model}}）的車險將於 {{expiry}} 到期，{{days}}。
保險公司：{{insurer}}
保單號碼：{{policy}}
目前保費：{{premium}}

為避免強制險與任意險保障中斷，建議提前辦理續保。需要的話我可以先幫您試算方案。

方便的話直接回覆這則訊息，或告訴我方便聯繫的時間。謝謝您。`;

export const SAMPLE_VARS: Record<string, string> = {
  name: "陳怡君",
  agent: "林夥伴",
  plate: "ABC-1234",
  model: "Toyota Corolla Cross",
  expiry: "2026年12月20日",
  days: "19 天後到期",
  insurer: "富邦產險",
  policy: "FBN-2026-1001",
  premium: "NT$ 18,600",
  phone: "0912-345-678",
  coverage: "強制險、車體險乙式",
};

export function renderTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    return vars[key] ?? "";
  });
}
