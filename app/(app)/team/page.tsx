import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatTaipeiLogin } from "@/lib/dates";
import { listDistrictMembers } from "@/lib/data";
import { getDb } from "@/lib/db";
import { entryLabel, isSupervisor } from "@/lib/org";

export const metadata = { title: "轄下" };

export default async function TeamPage() {
  const user = await requireUser();
  if (!isSupervisor(user.jobRank, user.district) || !user.district) redirect("/");
  const members = await listDistrictMembers(await getDb(), user.district, user.id);

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-semibold">轄下</h1>
        <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
          {user.district} · 你是 {user.jobRank}。這裡只看同一區的夥伴有沒有把車險客戶打進系統、打了幾筆，以及最近登入（台北時間）。
          看不到客戶姓名、車牌或其他內容，也不能修改或刪除他們的客戶。
        </p>
      </div>
      {members.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-6 text-sm text-muted-foreground">這個區目前沒有其他夥伴。</p>
      ) : (
        <ul className="grid gap-3">
          {members.map((member) => (
            <li key={member.id} className="rounded-2xl border bg-card px-4 py-3">
              <h2 className="font-medium">{member.displayName}</h2>
              <p className="text-sm text-muted-foreground">
                {member.username} · {member.jobRank ?? "未設定職級"} · {entryLabel(member.clientCount)} ·{" "}
                {member.clientCount} 筆
              </p>
              <p className="text-xs text-muted-foreground">
                最近登入：{member.lastLoginAt ? formatTaipeiLogin(member.lastLoginAt) : "尚未登入"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
