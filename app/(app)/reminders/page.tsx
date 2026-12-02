import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { markAllRead, markRead } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { dayPhrase, renewalStatus, slashDate } from "@/lib/car-renewals";
import { REMINDER_META } from "@/lib/constants";
import { listClients, readKeys, remindersFor } from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata = { title: "提醒" };

export default async function RemindersPage() {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [clients, reads] = await Promise.all([listClients(db, user.id), readKeys(db, user.id)]);
  const items = remindersFor(clients, reads, today);
  const unread = items.filter((item) => !item.read);

  return (
    <div className="car-page grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">到期提醒</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[#3E4E6B]">
            強制險或任意險在 60 天內到期，以及已過期、還沒續保的客戶會出現在這裡。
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
        <div className="car-empty">未來 60 天沒有即將到期的車險，也沒有已過期未續保的客戶。</div>
      ) : (
        <ul className="grid gap-3">
          {items.map((item) => {
            const meta = REMINDER_META[item.level];
            const status = renewalStatus(item.days);
            return (
              <li
                key={`${item.client.id}-${item.level}`}
                className={item.read ? "car-card opacity-70" : "car-card"}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`car-pill ${status.key}`}>{status.label}</span>
                  <span className="text-xs text-[#3E4E6B]">{meta.detail}</span>
                  {item.read ? <span className="text-xs text-[#3E4E6B]">已讀</span> : null}
                </div>
                <h2 className="mt-2 font-semibold">
                  <Link href={`/clients?q=${encodeURIComponent(item.client.plate)}`} className="hover:underline">
                    {item.client.name}
                  </Link>
                  <span className="ml-2 text-sm font-normal text-[#3E4E6B]">{item.client.plate}</span>
                </h2>
                <p className="mt-1 text-sm text-[#3E4E6B]">
                  {item.label} · {slashDate(item.iso)} · {dayPhrase(item.days)}
                </p>
                {item.read ? null : (
                  <form action={markRead} className="mt-3">
                    <input type="hidden" name="clientId" value={item.client.id} />
                    <input type="hidden" name="bucket" value={item.level} />
                    <SubmitButton variant="outline" className="h-10 bg-white">
                      標為已讀
                    </SubmitButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
