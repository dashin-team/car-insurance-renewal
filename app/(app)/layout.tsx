import { AppShell } from "@/components/shell";
import { openPreliminaryNotices } from "@/lib/claims";
import { listClaims, listClients, readKeys, remindersFor } from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [clients, reads, claims] = await Promise.all([
    listClients(db, user.id),
    readKeys(db, user.id),
    listClaims(db, user.id),
  ]);
  const expiryUnread = remindersFor(clients, reads, today).filter((item) => !item.read).length;
  const claimNotices = openPreliminaryNotices(claims, today).length;

  return (
    <AppShell user={user} expiryUnread={expiryUnread} claimNotices={claimNotices}>
      {children}
    </AppShell>
  );
}
