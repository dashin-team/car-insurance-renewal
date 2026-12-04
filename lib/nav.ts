import type { Role } from "@/lib/constants";
import { isSupervisor, type JobRank } from "@/lib/org";

export const DOCUMENT_DOWNLOAD_LABEL = "文件下載";

export const DOCUMENT_DOWNLOAD_HREF =
  "https://www.fubon.com/insurance/home/policyholder/others/document-download/index.html";

export type AppNavKey = "home" | "clients" | "documents" | "claims" | "quotes" | "team" | "settings" | "admin";

export type AppNavItem = {
  key: AppNavKey;
  href: string;
  label: string;
  external?: boolean;
};

type NavUser = {
  role: Role;
  jobRank: JobRank | null;
  district: string | null;
};

const documentsItem: AppNavItem = {
  key: "documents",
  href: DOCUMENT_DOWNLOAD_HREF,
  label: DOCUMENT_DOWNLOAD_LABEL,
  external: true,
};

/** Side and mobile navigation for every logged-in role. */
export function appNavItems(user: NavUser): AppNavItem[] {
  const items: AppNavItem[] = [
    { key: "home", href: "/", label: "總覽" },
    { key: "clients", href: "/clients", label: "客戶" },
    { key: "claims", href: "/claims", label: "車禍理賠追蹤" },
    { key: "quotes", href: "/quotes", label: "車險預約報價單" },
  ];
  if (isSupervisor(user.jobRank, user.district)) {
    items.push(documentsItem, { key: "team", href: "/team", label: "轄下" });
  } else {
    items.push(documentsItem);
  }
  items.push({ key: "settings", href: "/settings", label: "設定" });
  if (user.role === "admin") {
    items.push({ key: "admin", href: "/admin/users", label: "人員管理" });
  }
  return items;
}
