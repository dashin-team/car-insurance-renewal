import Link from "next/link";
import { MonthSelect } from "@/components/month-select";
import { CopyButton } from "@/components/copy-button";
import { ExpiryBadge } from "@/components/expiry-badge";
import { BUCKETS, BUCKET_META, type Bucket } from "@/lib/constants";
import { listClients, monthOptions, policiesFor } from "@/lib/data";
import { formatLongDate, formatMonthLabel, formatSlashDate, greeting, taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { renewalMessage } from "@/lib/messages";
import { requireUser } from "@/lib/auth";
import { SiteLogo } from "@/components/site-logo";
import { cn } from "@/lib/utils";

export const metadata = { title: "續保總覽" };

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function asBucket(value: string): Bucket | "" {
  return BUCKETS.includes(value as Bucket) ? (value as Bucket) : "";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string | string[]; bucket?: string | string[] }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const today = taipeiToday();
  const month = /^\d{4}-\d{2}$/.test(one(params.month)) ? one(params.month) : "";
  const bucket = asBucket(one(params.bucket));
  const clients = await listClients(await getDb(), user.id);
  const summary = policiesFor(clients, today, month || undefined);
  const visible = bucket ? summary.items.filter((item) => item.bucket === bucket) : summary.items;
  const urgent = summary.counts.expired + summary.counts.d30;
  const months = monthOptions(clients, today).map((value) => ({
    value,
    label: formatMonthLabel(value),
  }));

  function href(nextBucket: string) {
    const query = new URLSearchParams();
    if (month) query.set("month", month);
    if (nextBucket && nextBucket !== bucket) query.set("bucket", nextBucket);
    const text = query.toString();
    return text ? `/?${text}` : "/";
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-2xl bg-[#13262f] px-5 py-6 text-[#f6f1e6] sm:px-6">
        <SiteLogo className="h-12 sm:h-14" />
        <h1 className="mt-2 text-2xl font-semibold">
          {greeting()}，{user.displayName}
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-[#f6f1e6]/75">
          今天是 {formatSlashDate(today)}。
          {clients.length === 0
            ? "還沒有客戶，新增第一筆保單後，這裡會依到期日排列。"
            : month
              ? `${formatMonthLabel(month)}有 ${urgent} 件已到期或在 30 天內到期。`
              : `目前有 ${urgent} 件已到期或在 30 天內到期。`}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {BUCKETS.filter((key) => key !== "later").map((key) => {
          const meta = BUCKET_META[key];
          const active = bucket === key;
          return (
            <Link
              key={key}
              href={href(key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-2xl border bg-card p-4 shadow-sm",
                active && "ring-2 ring-[#13262f]",
              )}
            >
              <span className={cn("mb-3 block h-1.5 w-10 rounded-full", meta.bar)} />
              <p className="text-xs text-muted-foreground">{meta.label}</p>
              <p className="mt-1 text-3xl font-semibold tabular">{summary.counts[key]}</p>
              <p className="mt-1 text-xs text-muted-foreground">{meta.range}</p>
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <MonthSelect month={month} bucket={bucket} months={months} />
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={href("")} className={cn("rounded-full px-3 py-1.5", !bucket ? "bg-[#13262f] text-white" : "bg-white")}>
            全部 {summary.items.length}
          </Link>
          <Link href="/clients/new" className="rounded-full bg-[#c4a265] px-3 py-1.5 font-medium text-[#13262f]">
            新增客戶
          </Link>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card px-5 py-10 text-center">
          <p className="font-medium">{clients.length === 0 ? "客戶簿還是空的" : "這個條件下沒有保單"}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {clients.length === 0 ? "先新增一位車主，或從 CSV 匯入既有名單。" : "換一個月份，或清除到期區間。"}
          </p>
          <Link href="/clients/new" className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm text-primary-foreground">
            新增客戶
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3">
          {visible.map((item) => {
            const meta = BUCKET_META[item.bucket];
            return (
              <li key={item.client.id} className={cn("overflow-hidden rounded-2xl border shadow-sm", meta.wash)}>
                <div className="flex">
                  <span className={cn("w-1.5 shrink-0", meta.bar)} aria-hidden />
                  <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/clients/${item.client.id}`} className="font-semibold hover:underline">
                          {item.client.name}
                        </Link>
                        <ExpiryBadge bucket={item.bucket} days={item.days} />
                      </div>
                      <p className="mt-1 text-sm">
                        <span className="font-medium tracking-wide">{item.client.plate}</span>
                        {item.client.carModel ? <span className="text-muted-foreground"> · {item.client.carModel}</span> : null}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.client.insurer || "未填保險公司"} · 到期 {formatLongDate(item.client.policyEnd)}
                        {item.client.policyNumber ? ` · ${item.client.policyNumber}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <CopyButton text={renewalMessage(user, item.client, today)} label="複製訊息" />
                      <Link
                        href={`/clients/${item.client.id}/edit`}
                        className="inline-flex h-10 items-center rounded-lg border bg-white px-3 text-sm"
                      >
                        編輯
                      </Link>
                    </div>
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
