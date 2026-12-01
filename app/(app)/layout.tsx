import { AppShell } from "@/components/shell";
import { listClients, readKeys, remindersFor } from "@/lib/data";
import { taipeiToday } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const today = taipeiToday();
  const db = await getDb();
  const [clients, reads] = await Promise.all([listClients(db, user.id), readKeys(db, user.id)]);
  const unread = remindersFor(clients, reads, today).filter((item) => !item.read)
    .length;

  return (
    <AppShell user={user} unread={unread}>
      {children}
    </AppShell>
  );
}
