import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { ExpiryBadge } from "@/components/expiry-badge";
import { ImportCsvDialog } from "@/components/import-csv-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { requireUser } from "@/lib/auth";
import { bucketOf, daysUntil, formatLongDate, taipeiToday } from "@/lib/dates";
import { clientMatches, listClients } from "@/lib/data";
import { formatPremium } from "@/lib/format";
import { getDb } from "@/lib/db";
import { renewalMessage } from "@/lib/messages";
import { controlClass } from "@/components/field";

export const metadata = { title: "客戶" };

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const user = await requireUser();
  const query = one((await searchParams).q).slice(0, 80);
  const today = taipeiToday();
  const clients = (await listClients(await getDb(), user.id))
    .filter((client) => clientMatches(client, query))
    .sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
  const exportHref = query
    ? `/api/clients/export?q=${encodeURIComponent(query)}`
    : "/api/clients/export";

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">客戶名單</h1>
          <p className="mt-1 text-sm text-muted-foreground">只顯示你自己的車險客戶。共 {clients.length} 筆。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ImportCsvDialog />
          <a href={exportHref} className={cn(buttonVariants({ variant: "outline" }), "h-10 bg-white")}>
            <Download />
            匯出
          </a>
          <Link href="/clients/new" className={cn(buttonVariants(), "h-10")}>
            <Plus />
            新增
          </Link>
        </div>
      </div>

      <form action="/clients" className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="q">
          搜尋客戶
        </label>
        <Input
          id="q"
          name="q"
          defaultValue={query}
          placeholder="搜尋姓名、車牌、電話、保險公司或保單號碼"
          className={controlClass}
        />
        <Button type="submit" className="h-11">
          搜尋
        </Button>
      </form>

      {clients.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card px-5 py-10 text-center">
          <p className="font-medium">{query ? "沒有符合的客戶" : "還沒有客戶"}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {query ? "試著改搜尋字，或清除條件。" : "新增一筆，或匯入 CSV。"}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {clients.map((client) => {
            const days = daysUntil(client.policyEnd, today);
            const bucket = bucketOf(days);
            return (
              <li key={client.id} className="rounded-2xl border bg-card p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/clients/${client.id}`} className="text-base font-semibold hover:underline">
                        {client.name}
                      </Link>
                      <ExpiryBadge bucket={bucket} days={days} />
                    </div>
                    <p className="mt-1 text-sm">
                      <span className="font-medium tracking-wide">{client.plate}</span>
                      <span className="text-muted-foreground">
                        {client.carModel ? ` · ${client.carModel}` : ""}
                        {client.insurer ? ` · ${client.insurer}` : ""}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {client.contact || "未填聯絡方式"} · 到期 {formatLongDate(client.policyEnd)} · {formatPremium(client.premium)}
                    </p>
                    {client.coverageNotes ? (
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-foreground/80">{client.coverageNotes}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <CopyButton text={renewalMessage(user, client, today)} label="複製訊息" />
                    <Link href={`/clients/${client.id}/edit`} className="inline-flex h-10 items-center rounded-lg border bg-white px-3 text-sm">
                      編輯
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
