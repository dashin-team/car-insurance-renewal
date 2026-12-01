import { CarBoard } from "@/components/car-board";
import { requireUser } from "@/lib/auth";
import { listClients } from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata = { title: "車險續保通知" };

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; deleted?: string | string[] }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const query = one(params.q).slice(0, 80);
  const today = taipeiToday();
  const clients = await listClients(await getDb(), user.id);
  return <CarBoard clients={clients} today={today} initialQuery={query} deleted={one(params.deleted) === "1"} />;
}
