import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteClientButton } from "@/components/delete-client-button";
import { ExpiryBadge } from "@/components/expiry-badge";
import { HookButton } from "@/components/hook-button";
import { MessagePanel } from "@/components/message-panel";
import { requireUser } from "@/lib/auth";
import { getClient } from "@/lib/data";
import { bucketOf, daysUntil, formatLongDate, formatSlashDate, taipeiToday } from "@/lib/dates";
import { formatPremium } from "@/lib/format";
import { getDb } from "@/lib/db";
import { renewalMessage } from "@/lib/messages";

export const metadata = { title: "客戶資料" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const client = await getClient(await getDb(), user.id, id);
  if (!client) notFound();
  const today = taipeiToday();
  const days = daysUntil(client.policyEnd, today);
  const phone = client.contact.replace(/[-\s]/g, "");
  const callable = /^0\d{8,10}$/.test(phone);

  return (
    <div className="grid gap-5">
      <div>
        <Link href="/clients" className="text-sm text-muted-foreground hover:text-foreground">
          ← 返回客戶名單
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{client.name}</h1>
          <ExpiryBadge bucket={bucketOf(days)} days={days} />
        </div>
        <p className="mt-1 text-sm tracking-wide text-muted-foreground">{client.plate}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="order-2 rounded-2xl border bg-card p-4 shadow-sm lg:order-1">
          <h2 className="font-semibold">保單</h2>
          <dl className="mt-3 grid grid-cols-[6.5rem_1fr] gap-y-2 text-sm">
            <dt className="text-muted-foreground">車型</dt>
            <dd>{client.carModel || "未填"}</dd>
            <dt className="text-muted-foreground">電話 / LINE</dt>
            <dd>
              {client.contact || "未填"}
              {callable ? (
                <a href={`tel:${phone}`} className="ml-2 text-primary underline-offset-4 hover:underline">
                  撥打
                </a>
              ) : null}
            </dd>
            <dt className="text-muted-foreground">保險公司</dt>
            <dd>{client.insurer || "未填"}</dd>
            <dt className="text-muted-foreground">保單號碼</dt>
            <dd>{client.policyNumber || "未填"}</dd>
            <dt className="text-muted-foreground">起保日</dt>
            <dd>{client.policyStart ? formatSlashDate(client.policyStart) : "未填"}</dd>
            <dt className="text-muted-foreground">到期日</dt>
            <dd>{formatLongDate(client.policyEnd)}</dd>
            <dt className="text-muted-foreground">保費</dt>
            <dd>{formatPremium(client.premium)}</dd>
          </dl>
          <h3 className="mt-4 text-sm font-medium">保障內容</h3>
          <p className="mt-1 text-sm leading-6 whitespace-pre-wrap">{client.coverageNotes || "尚未填寫強制險或任意險項目。"}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/clients/${client.id}/edit`} className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm text-primary-foreground">
              編輯資料
            </Link>
            <DeleteClientButton id={client.id} name={client.name} plate={client.plate} />
            <HookButton clientId={client.id} configured={Boolean(process.env.REMINDER_WEBHOOK_URL)} />
          </div>
        </section>
        <div className="order-1 lg:order-2">
          <MessagePanel initial={renewalMessage(user, client, today)} />
        </div>
      </div>
    </div>
  );
}
