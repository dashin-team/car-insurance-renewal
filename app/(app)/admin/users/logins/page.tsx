import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatTaipeiLogin } from "@/lib/dates";
import { listLoginEvents } from "@/lib/data";
import { getDb } from "@/lib/db";

export const metadata = { title: "登入紀錄" };

export default async function LoginHistoryPage() {
  await requireAdmin();
  const events = await listLoginEvents(await getDb());

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-semibold">登入紀錄</h1>
        <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
          最近成功登入的時間與帳號。時間是台北時間，最多顯示 200 筆。人員名單上的「最近登入」是每一個人的最後一次。
        </p>
        <Link
          href="/admin/users"
          className="mt-2 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          返回人員管理
        </Link>
      </div>
      {events.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-6 text-sm text-muted-foreground">還沒有登入紀錄。</p>
      ) : (
        <ul className="grid gap-2">
          {events.map((event) => (
            <li key={event.id} className="rounded-2xl border bg-card px-4 py-3 text-sm">
              <span className="font-medium tabular">
                {event.loggedInAt ? formatTaipeiLogin(event.loggedInAt) : "—"}
              </span>
              <span className="text-muted-foreground"> · {event.username}</span>
              {event.displayName ? <span className="text-muted-foreground"> · {event.displayName}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
