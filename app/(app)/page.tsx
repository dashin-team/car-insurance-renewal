import Link from "next/link";
import { HomeCarList } from "@/components/car-home-list";
import { requireUser } from "@/lib/auth";
import { listClients } from "@/lib/data";
import { formatSlashDate, greeting, taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata = { title: "總覽" };

export default async function DashboardPage() {
  const user = await requireUser();
  const today = taipeiToday();
  const clients = await listClients(await getDb(), user.id);

  return (
    <div className="car-page grid gap-4">
      <div>
        <p className="text-sm text-[#3E4E6B]">{formatSlashDate(today)}</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#1B2A4A]">
          {greeting()}，{user.displayName}
        </h1>
      </div>
      <section className="car-home-card">
        <div className="car-home-head">
          <h2>🚗 車險續保通知</h2>
          <Link href="/clients">查看全部</Link>
        </div>
        <HomeCarList clients={clients} today={today} />
      </section>
    </div>
  );
}
