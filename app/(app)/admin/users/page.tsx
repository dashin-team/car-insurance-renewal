import { AccountCard, CreateAccountForm } from "@/components/admin-users";
import { requireAdmin } from "@/lib/auth";
import { listAccounts } from "@/lib/data";
import { getDb } from "@/lib/db";

export const metadata = { title: "夥伴帳號" };

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; notice?: string | string[] }>;
}) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const error = one(params.error);
  const notice = one(params.notice);
  const accounts = await listAccounts(await getDb());

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-semibold">夥伴帳號</h1>
        <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
          管理員可以建立帳號與重設密碼。這裡只看得到人數，看不到其他夥伴的客戶內容。
        </p>
      </div>
      {error ? <p className="rounded-xl bg-[#f8e6e4] px-3 py-2 text-sm text-[#8d2424]">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-[#e4f3f2] px-3 py-2 text-sm text-[#0f5c59]">{notice}</p> : null}
      <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="font-semibold">建立帳號</h2>
        <div className="mt-3">
          <CreateAccountForm />
        </div>
      </section>
      <div className="grid gap-3">
        {accounts.map((account) => (
          <AccountCard key={account.id} account={account} self={account.id === admin.id} />
        ))}
      </div>
    </div>
  );
}
