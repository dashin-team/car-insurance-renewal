export function formatPremium(premium: number | null): string {
  if (premium === null) return "未填";
  return `NT$ ${premium.toLocaleString("zh-TW")}`;
}

export function roleLabel(role: "admin" | "agent"): string {
  return role === "admin" ? "管理員" : "夥伴";
}
