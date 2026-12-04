"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  ClipboardList,
  ExternalLink,
  FileDown,
  LayoutDashboard,
  LogOut,
  Network,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { logout } from "@/lib/actions";
import { roleLabel } from "@/lib/format";
import { appNavItems, type AppNavItem, type AppNavKey } from "@/lib/nav";
import type { SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SiteLogo } from "@/components/site-logo";
import { Button } from "@/components/ui/button";

const ICONS: Record<AppNavKey, typeof LayoutDashboard> = {
  home: LayoutDashboard,
  clients: Users,
  documents: FileDown,
  claims: ClipboardList,
  quotes: CalendarClock,
  team: Network,
  settings: Settings,
  admin: Shield,
};

function isCurrent(pathname: string, item: AppNavItem) {
  if (item.external) return false;
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function noticeCount(key: AppNavKey, expiryUnread: number, claimNotices: number, quoteDue: number) {
  if (key === "home") return expiryUnread;
  if (key === "claims") return claimNotices;
  if (key === "quotes") return quoteDue;
  return 0;
}

export function AppShell({
  user,
  expiryUnread,
  claimNotices,
  quoteDue,
  children,
}: {
  user: SessionUser;
  expiryUnread: number;
  claimNotices: number;
  quoteDue: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const items = appNavItems(user);
  const mobileNavRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = mobileNavRef.current;
    if (!list) return;
    const current = list.querySelector<HTMLElement>('[aria-current="page"]');
    if (!current) {
      list.scrollLeft = 0;
      return;
    }
    const listBox = list.getBoundingClientRect();
    const itemBox = current.getBoundingClientRect();
    const outOfView = itemBox.left < listBox.left - 1 || itemBox.right > listBox.right + 1;
    if (!outOfView) {
      if (list.scrollLeft < 1) list.scrollLeft = 0;
      return;
    }
    current.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [pathname, items.length]);

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="hidden bg-[#0f2340] text-[#f4efe6] md:flex md:min-h-dvh md:flex-col">
        <div className="px-5 pt-6 pb-5">
          <Brand />
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="主要">
          {items.map((item) => (
            <NavLink
              key={item.key}
              item={item}
              current={isCurrent(pathname, item)}
              unread={noticeCount(item.key, expiryUnread, claimNotices, quoteDue)}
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
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-[#0f2340] px-4 py-3 text-[#f4efe6] md:hidden">
          <Brand compact />
          <div className="flex items-center gap-2">
            <Link
              href="/claims"
              className="relative grid size-10 place-items-center rounded-lg hover:bg-white/10"
              aria-label={claimNotices ? `車禍理賠追蹤，${claimNotices} 則可申請初判表` : "車禍理賠追蹤"}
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
          <ul ref={mobileNavRef} className="flex overflow-x-auto">
            {items.map((item) => {
              const current = isCurrent(pathname, item);
              const Icon = ICONS[item.key];
              const count = noticeCount(item.key, expiryUnread, claimNotices, quoteDue);
              return (
                <li key={item.key} className="min-w-[4.5rem] flex-1">
                  <ItemLink
                    item={item}
                    current={current}
                    className={cn(
                      "relative flex h-[4.25rem] flex-col items-center justify-center gap-0.5 px-1 text-center text-[10px] leading-[1.15]",
                      current ? "text-[#0f2340]" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-5 shrink-0" />
                    <span className="line-clamp-2 max-w-full">{item.label}</span>
                    {count > 0 ? (
                      <span className="absolute top-1 right-1">
                        <Count count={count} />
                      </span>
                    ) : null}
                  </ItemLink>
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
    <Link href="/" className={cn("inline-flex min-w-0 items-center", compact && "max-w-[calc(100%-6.5rem)]")}>
      <SiteLogo variant="bar" tone="light" className={compact ? "text-sm" : "text-base"} />
    </Link>
  );
}

function NavLink({ item, current, unread }: { item: AppNavItem; current: boolean; unread: number }) {
  const Icon = ICONS[item.key];
  return (
    <ItemLink
      item={item}
      current={current}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-[#f4efe6]/75 hover:bg-white/10 hover:text-white",
        current && "bg-white/10 text-white shadow-[inset_3px_0_0_#f5a00f]",
      )}
    >
      <Icon className="size-4" />
      <span className="flex-1">{item.label}</span>
      {item.external ? <ExternalLink className="size-3 shrink-0 opacity-70" aria-hidden="true" /> : null}
      {unread > 0 ? <Count count={unread} /> : null}
    </ItemLink>
  );
}

function ItemLink({
  item,
  current,
  className,
  children,
}: {
  item: AppNavItem;
  current: boolean;
  className: string;
  children: React.ReactNode;
}) {
  if (item.external) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer" className={cn("relative", className)}>
        {children}
        <span className="sr-only">（另開新分頁）</span>
      </a>
    );
  }
  return (
    <Link href={item.href} aria-current={current ? "page" : undefined} className={className}>
      {children}
    </Link>
  );
}

function Count({ count }: { count: number }) {
  return (
    <span className="grid min-w-5 place-items-center rounded-full bg-[#f5a00f] px-1.5 text-[10px] font-semibold text-[#0f2340] tabular">
      {count > 99 ? "99+" : count}
    </span>
  );
}
