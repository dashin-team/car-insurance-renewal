import type { Metadata, Viewport } from "next";
import "@fontsource/noto-sans-tc/400.css";
import "@fontsource/noto-sans-tc/500.css";
import "@fontsource/noto-sans-tc/700.css";
import { seedPartnersAtStartup } from "@/lib/partner-seed";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "車險小管家",
    template: "%s · 車險小管家",
  },
  description: "車險客戶、到期提醒、車禍理賠與續保訊息。",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0f2340",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PHASE !== "phase-production-build") {
    try {
      await seedPartnersAtStartup();
    } catch {
      console.error("[車險續保通知] 這次請求尚未寫入夥伴帳號。");
    }
  }
  return (
    <html lang="zh-Hant" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
