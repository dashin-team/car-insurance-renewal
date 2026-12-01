import { PasswordForm, ProfileForm } from "@/components/settings-forms";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "設定" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold">設定</h1>
        <p className="mt-1 text-sm text-muted-foreground">帳號 {user.username}</p>
      </div>

      <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="font-semibold">顯示名稱</h2>
        <div className="mt-3">
          <ProfileForm displayName={user.displayName} />
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="font-semibold">變更密碼</h2>
        <p className="mt-1 text-sm text-muted-foreground">更新後，其他裝置需要重新登入。</p>
        <div className="mt-3">
          <PasswordForm />
        </div>
      </section>
    </div>
  );
}
