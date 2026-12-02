"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutDashboard, LogOut, Network, Settings, Shield, Users } from "lucide-react";
import { logout } from "@/lib/actions";
import { roleLabel } from "@/lib/format";
import { isSupervisor } from "@/lib/org";
import type { SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SiteLogo } from "@/components/site-logo";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/", label: "總覽", icon: LayoutDashboard },
  { href: "/clients", label: "客戶", icon: Users },
  { href: "/claims", label: "理賠進度追蹤", icon: ClipboardList },
  { href: "/settings", label: "設定", icon: Settings },
];

function isCurrent(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  user,
  expiryUnread,
  claimNotices,
  children,
}: {
  user: SessionUser;
  expiryUnread: number;
  claimNotices: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const teamItem = { href: "/team", label: "轄下", icon: Network, count: 0 };
  const supervisor = isSupervisor(user.jobRank, user.district);
  const counted = NAV.map((item) => ({
    ...item,
    count: item.href === "/" ? expiryUnread : item.href === "/claims" ? claimNotices : 0,
  }));
  const items = [
    ...counted.slice(0, 3),
    ...(supervisor ? [teamItem] : []),
    counted[3],
    ...(user.role === "admin" ? [{ href: "/admin/users", label: "人員管理", icon: Shield, count: 0 }] : []),
  ];
  const mobileItems = items;

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="hidden bg-[#13262f] text-[#f4efe6] md:flex md:min-h-dvh md:flex-col">
        <div className="px-5 pt-6 pb-5">
          <Brand />
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="主要">
          {items.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              label={item.label}
              current={isCurrent(pathname, item.href)}
              icon={item.icon}
              unread={item.count}
            />
          ))}
        </nav>
        <div className="border-t border-white/10 p-4">
          <p className="truncate text-sm font-medium">{user.displayName}</p>
          <p className="truncate text-xs text-[#f4efe6]/60">
            {user.username} · {roleLabel(user.role)}
          </p>
          <form action={logout} className="mt-3">
            <Button
              type="submit"
              variant="ghost"
              className="h-9 w-full justify-start px-2 text-[#f4efe6] hover:bg-white/10 hover:text-white"
            >
              <LogOut />
              登出
            </Button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-[#13262f] px-4 py-3 text-[#f4efe6] md:hidden">
          <Brand compact />
          <div className="flex items-center gap-2">
            <Link
              href="/claims"
              className="relative grid size-10 place-items-center rounded-lg hover:bg-white/10"
              aria-label={claimNotices ? `理賠進度追蹤，${claimNotices} 則可申請初判表` : "理賠進度追蹤"}
            >
              <ClipboardList className="size-5" />
              {claimNotices > 0 ? <Count count={claimNotices} /> : null}
            </Link>
            <form action={logout}>
              <button
                type="submit"
                className="grid size-10 place-items-center rounded-lg hover:bg-white/10"
                aria-label="登出"
              >
                <LogOut className="size-5" />
              </button>
            </form>
          </div>
        </header>
        <main id="content" className="mx-auto w-full max-w-5xl px-4 py-5 pb-28 md:px-8 md:py-8 md:pb-10">
          {children}
        </main>
        <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-[#fffdf8]/95 backdrop-blur md:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          aria-label="主要"
        >
          <ul
            className={
              mobileItems.length > 5 ? "grid grid-cols-6" : mobileItems.length > 4 ? "grid grid-cols-5" : "grid grid-cols-4"
            }
          >
            {mobileItems.map((item) => {
              const current = isCurrent(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative flex h-16 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[11px] leading-tight",
                      current ? "text-[#13262f]" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-5" />
                    {item.label}
                    {item.count > 0 ? (
                      <span className="absolute top-1.5 right-[calc(50%-22px)]">
                        <Count count={item.count} />
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex max-w-full items-center">
      <SiteLogo className={compact ? "h-11" : "h-14"} />
    </Link>
  );
}

function NavLink({
  href,
  label,
  current,
  icon: Icon,
  unread,
}: {
  href: string;
  label: string;
  current: boolean;
  icon: typeof LayoutDashboard;
  unread: number;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-[#f4efe6]/75 hover:bg-white/10 hover:text-white",
        current && "bg-white/10 text-white shadow-[inset_3px_0_0_#c4a265]",
      )}
    >
      <Icon className="size-4" />
      <span className="flex-1">{label}</span>
      {unread > 0 ? <Count count={unread} /> : null}
    </Link>
  );
}

function Count({ count }: { count: number }) {
  return (
    <span className="grid min-w-5 place-items-center rounded-full bg-[#c4a265] px-1.5 text-[10px] font-semibold text-[#13262f] tabular">
      {count > 99 ? "99+" : count}
    </span>
  );
}
