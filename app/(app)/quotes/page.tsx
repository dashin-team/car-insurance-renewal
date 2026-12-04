import { QuoteBoard } from "@/components/quote-board";
import { requireUser } from "@/lib/auth";
import { listClients, listQuotes } from "@/lib/data";
import { getDb } from "@/lib/db";

export const metadata = { title: "車險預約報價單" };

export default async function QuotesPage() {
  const user = await requireUser();
  const db = await getDb();
  const [quotes, clients] = await Promise.all([listQuotes(db, user.id), listClients(db, user.id)]);
  return <QuoteBoard quotes={quotes} clients={clients} />;
}
