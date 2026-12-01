import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { SubmitButton } from "@/components/submit-button";
import { markAllRead, markRead } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { REMINDER_META } from "@/lib/constants";
import { listClients, readKeys, remindersFor } from "@/lib/data";
import { formatLongDate, taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { renewalMessage } from "@/lib/messages";

export const metadata = { title: "提醒" };

export default async function RemindersPage() {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [clients, reads] = await Promise.all([listClients(db, user.id), readKeys(db, user.id)]);
  const items = remindersFor(clients, reads, today);
  const unread = items.filter((item) => !item.read);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">到期提醒</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
            到期前 60、30、7 天，以及已到期的保單會出現在這裡。進入下一個時間點時會再標成未讀。
          </p>
        </div>
        {unread.length > 0 ? (
          <form action={markAllRead}>
            <SubmitButton variant="outline" className="h-10 bg-white" pendingLabel="更新中…">
              全部標為已讀
            </SubmitButton>
          </form>
        ) : null}
      </div>

      <p className="text-sm">
        未讀 <span className="font-semibold tabular">{unread.length}</span>
        <span className="text-muted-foreground"> / 共 {items.length}</span>
      </p>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card px-5 py-10 text-center">
          <p className="font-medium">未來 60 天沒有即將到期的保單</p>
          <p className="mt-2 text-sm text-muted-foreground">已到期的客戶也會留在這份清單，直到你更新到期日。</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {items.map((item) => {
            const meta = REMINDER_META[item.level];
            return (
              <li
                key={`${item.client.id}-${item.level}`}
                className={item.read ? "rounded-2xl border bg-card/70 p-4 opacity-70" : "rounded-2xl border bg-card p-4 shadow-sm"}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#13262f] px-2 py-0.5 text-xs text-[#f6f1e6]">{meta.label}</span>
                  {item.read ? <span className="text-xs text-muted-foreground">已讀</span> : null}
                </div>
                <h2 className="mt-2 font-semibold">
                  <Link href={`/clients/${item.client.id}`} className="hover:underline">
                    {item.client.name}
                  </Link>
                  <span className="ml-2 text-sm font-normal tracking-wide text-muted-foreground">{item.client.plate}</span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {meta.detail} · {formatLongDate(item.client.policyEnd)}
                  {item.client.insurer ? ` · ${item.client.insurer}` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={renewalMessage(user, item.client, today)} label="複製訊息" />
                  {item.read ? null : (
                    <form action={markRead}>
                      <input type="hidden" name="clientId" value={item.client.id} />
                      <input type="hidden" name="bucket" value={item.level} />
                      <SubmitButton variant="outline" className="h-10 bg-white">
                        標為已讀
                      </SubmitButton>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
