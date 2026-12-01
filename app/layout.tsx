import type { Metadata, Viewport } from "next";
import "@fontsource/noto-sans-tc/400.css";
import "@fontsource/noto-sans-tc/500.css";
import "@fontsource/noto-sans-tc/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "車險續保通知",
    template: "%s · 車險續保通知",
  },
  description: "富邦產險南恩通訊處的車險客戶、到期提醒與續保訊息。",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#13262f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
