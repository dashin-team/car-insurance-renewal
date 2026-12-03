import Link from "next/link";
import { HomeCarList } from "@/components/car-home-list";
import { HomeClaimList } from "@/components/home-claim-list";
import { ExpiryReminders } from "@/components/expiry-reminders";
import { PreliminaryNotices } from "@/components/preliminary-notices";
import { requireUser } from "@/lib/auth";
import { listClaims, listClients, readKeys, remindersFor } from "@/lib/data";
import { formatSlashDate, greeting, taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata = { title: "總覽" };

export default async function DashboardPage() {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [clients, reads, claims] = await Promise.all([
    listClients(db, user.id),
    readKeys(db, user.id),
    listClaims(db, user.id),
  ]);

  return (
    <div className="car-page grid gap-4">
      <div>
        <p className="text-sm text-[#3E4E6B]">{formatSlashDate(today)}</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#1B2A4A]">
          {greeting()}，{user.displayName}
        </h1>
      </div>
      <PreliminaryNotices claims={claims} today={today} />
      <section className="car-home-card" aria-label="車禍理賠追蹤">
        <div className="car-home-head">
          <h2>車禍理賠追蹤</h2>
          <Link href="/claims">查看全部</Link>
        </div>
        <HomeClaimList claims={claims} />
      </section>
      <section className="car-home-card">
        <div className="car-home-head">
          <h2>🚗 車險續保通知</h2>
          <Link href="/clients">查看全部</Link>
        </div>
        <HomeCarList clients={clients} today={today} />
      </section>
      <ExpiryReminders items={remindersFor(clients, reads, today)} />
    </div>
  );
}
