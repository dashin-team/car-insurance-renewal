import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { markAllRead, markRead } from "@/lib/actions";
import { dayPhrase, renewalStatus, slashDate } from "@/lib/car-renewals";
import { REMINDER_META } from "@/lib/constants";
import type { ReminderItem } from "@/lib/types";

export function ExpiryReminders({ items }: { items: ReminderItem[] }) {
  const unread = items.filter((item) => !item.read);
  return (
    <section className="car-home-card" aria-label="到期提醒">
      <div className="car-home-head">
        <h2>到期提醒</h2>
        {unread.length > 0 ? (
          <form action={markAllRead}>
            <SubmitButton variant="outline" className="h-10 bg-white" pendingLabel="更新中…">
              全部標為已讀
            </SubmitButton>
          </form>
        ) : null}
      </div>
      <p className="car-note">
        強制險或任意險在 60 天內到期，以及已過期、還沒續保的客戶列在這裡。這份清單從「提醒」移到總覽。
      </p>
      <p className="car-note">
        未讀 <span className="font-semibold tabular">{unread.length}</span>
        <span> / 共 {items.length}</span>
      </p>
      {items.length === 0 ? (
        <div className="car-empty">未來 60 天沒有即將到期的車險，也沒有已過期未續保的客戶。</div>
      ) : (
        <ul className="grid gap-3">
          {items.map((item) => {
            const meta = REMINDER_META[item.level];
            const status = renewalStatus(item.days);
            return (
              <li key={`${item.client.id}-${item.level}`} className={item.read ? "car-card opacity-70" : "car-card"}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`car-pill ${status.key}`}>{status.label}</span>
                  <span className="text-xs text-[#3E4E6B]">{meta.detail}</span>
                  {item.read ? <span className="text-xs text-[#3E4E6B]">已讀</span> : null}
                </div>
                <h3 className="mt-2 font-semibold">
                  <Link href={`/clients?q=${encodeURIComponent(item.client.plate)}`} className="hover:underline">
                    {item.client.name}
                  </Link>
                  <span className="ml-2 text-sm font-normal text-[#3E4E6B]">{item.client.plate}</span>
                </h3>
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
    </section>
  );
}
