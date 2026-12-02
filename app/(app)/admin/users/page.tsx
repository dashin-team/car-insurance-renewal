import Link from "next/link";
import { AccountCard, CreateAccountForm } from "@/components/admin-users";
import { requireAdmin } from "@/lib/auth";
import { listAccounts } from "@/lib/data";
import { getDb } from "@/lib/db";

export const metadata = { title: "人員管理" };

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
  const enabledAdmins = accounts.filter((account) => account.role === "admin" && account.canLogin).length;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">人員管理</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
            新增人員、設定新密碼、把夥伴重設為共用初始密碼、開放或停用登入，以及刪除帳號。只有管理員可以管理人員，夥伴不能變更其他人的帳號。
            這裡看得到每個人的區、職級、有沒有打進客戶、筆數與最近登入（台北時間），看不到客戶內容。有客戶的帳號必須勾選確認才會刪除。
            夥伴仍只新增與刪除自己的客戶。主管在「轄下」只看自己那一區的打進狀態。
          </p>
        </div>
        <Link href="/admin/users/logins" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          登入紀錄
        </Link>
      </div>
      {error ? <p className="rounded-xl bg-[#f8e6e4] px-3 py-2 text-sm text-[#8d2424]">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-[#e4f3f2] px-3 py-2 text-sm text-[#0f5c59]">{notice}</p> : null}
      <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="font-semibold">新增人員</h2>
        <div className="mt-3">
          <CreateAccountForm />
        </div>
      </section>
      <div className="grid gap-3">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            self={account.id === admin.id}
            canDisableLogin={
              account.id !== admin.id &&
              !(account.role === "admin" && account.canLogin && enabledAdmins <= 1)
            }
          />
        ))}
      </div>
    </div>
  );
}
