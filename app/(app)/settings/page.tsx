import Link from "next/link";
import { PasswordForm, ProfileForm } from "@/components/settings-forms";
import { TemplateEditor } from "@/components/template-editor";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "設定" };

export default async function SettingsPage() {
  const user = await requireUser();
  const webhook = Boolean(process.env.REMINDER_WEBHOOK_URL);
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
        <p className="mt-1 text-sm text-muted-foreground">
          {user.role === "admin"
            ? "更新後，其他裝置需要重新登入。管理員可以設定 1–72 個字元，避免較短的管理員密碼無法在這裡更換。夥伴自行變更仍需 8–72 個字元。"
            : "更新後，其他裝置需要重新登入。新密碼需為 8–72 個字元。"}
        </p>
        <div className="mt-3">
          <PasswordForm admin={user.role === "admin"} />
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="font-semibold">續保訊息範本</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          每位夥伴有自己的範本。點欄位名稱可插入變數，客戶姓名、車牌和到期日會在複製時代入。
        </p>
        <div className="mt-3">
          <TemplateEditor template={user.messageTemplate} agentName={user.displayName} />
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4 text-sm leading-6 shadow-sm sm:p-5">
        <h2 className="font-semibold">外部提醒</h2>
        <p className="mt-1 text-muted-foreground">
          {webhook
            ? "已設定 REMINDER_WEBHOOK_URL。在客戶頁可以送出一則包含續保訊息的通知。"
            : "尚未設定。站內提醒已足夠日常使用。若要接到信箱或通訊軟體，請在伺服器環境變數設定 REMINDER_WEBHOOK_URL。"}
        </p>
        {user.role === "admin" ? (
          <Link href="/admin/users" className="mt-3 inline-flex font-medium text-primary underline-offset-4 hover:underline">
            人員管理
          </Link>
        ) : null}
      </section>
    </div>
  );
}
