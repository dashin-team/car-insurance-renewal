import { ClaimBoard } from "@/components/claim-board";
import { requireUser } from "@/lib/auth";
import { listClaims, listClients } from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata = { title: "理賠進度追蹤" };

export default async function ClaimsPage() {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [claims, clients] = await Promise.all([listClaims(db, user.id), listClients(db, user.id)]);
  return <ClaimBoard claims={claims} clients={clients} today={today} />;
}
