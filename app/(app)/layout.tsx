import { AppShell } from "@/components/shell";
import { openPreliminaryNotices } from "@/lib/claims";
import { listClaims, listClients, listQuotes, readKeys, remindersFor } from "@/lib/data";
import { dueQuoteCount } from "@/lib/quotes";
import { taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [clients, reads, claims, quotes] = await Promise.all([
    listClients(db, user.id),
    readKeys(db, user.id),
    listClaims(db, user.id),
    listQuotes(db, user.id),
  ]);
  const expiryUnread = remindersFor(clients, reads, today).filter((item) => !item.read).length;
  const claimNotices = openPreliminaryNotices(claims, today).length;
  const quoteDue = dueQuoteCount(quotes, today);

  return (
    <AppShell user={user} expiryUnread={expiryUnread} claimNotices={claimNotices} quoteDue={quoteDue}>
      {children}
    </AppShell>
  );
}
