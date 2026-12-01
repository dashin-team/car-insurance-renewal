import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientForm } from "@/components/client-form";
import { requireUser } from "@/lib/auth";
import { getClient } from "@/lib/data";
import { getDb } from "@/lib/db";

export const metadata = { title: "編輯客戶" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const client = await getClient(await getDb(), user.id, id);
  if (!client) notFound();

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div>
        <Link href={`/clients/${client.id}`} className="text-sm text-muted-foreground hover:text-foreground">
          ← 返回 {client.name}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">編輯 {client.plate}</h1>
      </div>
      <div className="rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <ClientForm client={client} />
      </div>
    </div>
  );
}
