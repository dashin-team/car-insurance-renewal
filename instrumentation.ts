export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { seedPartnersAtStartup } = await import("@/lib/partner-seed");
  try {
    await seedPartnersAtStartup();
  } catch {
    console.error("[車險續保通知] 啟動時尚未寫入夥伴帳號，會在第一次開啟頁面時再試。");
  }
}
