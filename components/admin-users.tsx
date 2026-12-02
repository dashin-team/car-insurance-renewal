"use client";

import { useActionState } from "react";
import {
  createAccount,
  removeAccount,
  resetAccountPassword,
  resetPartnerInitialPassword,
  setAccountLogin,
  setAccountOrg,
  setAccountRole,
} from "@/lib/actions";
import { entryLabel } from "@/lib/org";
import type { AccountRow, FormState } from "@/lib/types";
import { formatTaipeiDateTime, formatTaipeiLogin } from "@/lib/dates";
import { roleLabel } from "@/lib/format";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, controlClass } from "@/components/field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const initial: FormState = {};

export function CreateAccountForm() {
  const [state, action, pending] = useActionState(createAccount, initial);
  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="帳號" htmlFor="username" error={state.fieldErrors?.username}>
          <Input id="username" name="username" required className={controlClass} autoComplete="off" />
        </Field>
        <Field label="顯示名稱" htmlFor="displayName" error={state.fieldErrors?.displayName}>
          <Input id="displayName" name="displayName" required className={controlClass} />
        </Field>
        <Field
          label="初始密碼"
          htmlFor="password"
          error={state.fieldErrors?.password}
          hint="至少 8 個字元。短於 8 個字元時，只能使用環境變數 PARTNER_INITIAL_PASSWORD，英文字母不分大小寫。夥伴密碼的英文字母不分大小寫。請另行告知對方。"
        >
          <PasswordInput id="password" name="password" required autoComplete="new-password" />
        </Field>
        <Field label="角色" htmlFor="role" error={state.fieldErrors?.role}>
          <select id="role" name="role" defaultValue="agent" className="h-11 w-full rounded-lg border bg-white px-3 text-sm">
            <option value="agent">夥伴</option>
            <option value="admin">管理員</option>
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm" htmlFor="canLogin">
        <input id="canLogin" name="canLogin" type="checkbox" value="yes" defaultChecked className="size-4" />
        可以登入
      </label>
      {state.ok ? <p className="text-sm text-[#0f6e6b]">{state.ok}</p> : null}
      <Button type="submit" className="h-10 w-fit" disabled={pending}>
        {pending ? "建立中…" : "建立帳號"}
      </Button>
    </form>
  );
}

export function AccountCard({
  account,
  self,
  canDisableLogin,
}: {
  account: AccountRow;
  self: boolean;
  canDisableLogin: boolean;
}) {
  const [state, action, pending] = useActionState(resetAccountPassword, initial);
  const [initialState, initialAction, initialPending] = useActionState(resetPartnerInitialPassword, initial);
  return (
    <article className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">
            {account.displayName}
            {self ? <span className="ml-2 text-xs text-muted-foreground">（你）</span> : null}
          </h3>
          <p className="text-sm text-muted-foreground">
            {account.username} · {roleLabel(account.role)} · {account.jobRank ?? "未設定職級"} ·{" "}
            {account.district ?? "未分區"} · {entryLabel(account.clientCount)} · {account.clientCount} 筆 ·{" "}
            {account.canLogin ? "可登入" : "已停用登入"}
          </p>
          <p className="text-xs text-muted-foreground">建立於 {formatTaipeiDateTime(account.createdAt)}</p>
          <p className="text-xs text-muted-foreground">
            最近登入：{account.lastLoginAt ? formatTaipeiLogin(account.lastLoginAt) : "尚未登入"}
          </p>
        </div>
        <form action={setAccountRole}>
          <input type="hidden" name="id" value={account.id} />
          <label className="sr-only" htmlFor={`role-${account.id}`}>
            變更 {account.displayName} 的角色
          </label>
          <select
            id={`role-${account.id}`}
            name="role"
            defaultValue={account.role}
            className="h-9 rounded-lg border bg-white px-2 text-sm"
            onChange={(event) => event.currentTarget.form?.requestSubmit()}
          >
            <option value="agent">夥伴</option>
            <option value="admin">管理員</option>
          </select>
        </form>
      </div>
      <form action={setAccountOrg} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={account.id} />
        <Field label="職級" htmlFor={`rank-${account.id}`}>
          <select
            id={`rank-${account.id}`}
            name="jobRank"
            defaultValue={account.jobRank ?? ""}
            className="h-11 rounded-lg border bg-white px-2 text-sm"
          >
            <option value="">未設定</option>
            <option value="DM">DM</option>
            <option value="SP">SP</option>
            <option value="UM">UM</option>
            <option value="CA">CA</option>
          </select>
        </Field>
        <Field label="區" htmlFor={`district-${account.id}`}>
          <Input
            id={`district-${account.id}`}
            name="district"
            defaultValue={account.district ?? ""}
            placeholder="例如秋藝區"
            className={`${controlClass} w-36`}
          />
        </Field>
        <Button type="submit" variant="outline" className="h-11 bg-white">
          儲存職級
        </Button>
      </form>
      <div className="mt-3">
        {account.canLogin && !canDisableLogin ? (
          <p className="text-xs text-muted-foreground">
            {self ? "不能停用自己的登入。" : "至少要保留一位可以登入的管理員。"}
          </p>
        ) : (
          <form action={setAccountLogin}>
            <input type="hidden" name="id" value={account.id} />
            <input type="hidden" name="canLogin" value={account.canLogin ? "no" : "yes"} />
            <Button type="submit" variant="outline" className="h-9 bg-white">
              {account.canLogin ? "停用登入" : "開放登入"}
            </Button>
          </form>
        )}
      </div>
      <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={account.id} />
        <Field label="設定新密碼" htmlFor={`password-${account.id}`}>
          <PasswordInput
            id={`password-${account.id}`}
            name="password"
            required
            autoComplete="new-password"
            className="w-full sm:w-60"
          />
        </Field>
        <Button type="submit" variant="outline" className="h-11 bg-white" disabled={pending}>
          {pending ? "更新中…" : "設定"}
        </Button>
      </form>
      {account.role === "agent" ? (
        <p className="mt-1 text-xs text-muted-foreground">夥伴的新密碼英文字母不分大小寫，數字與其他字元必須相同。</p>
      ) : null}
      {account.role === "agent" ? (
        <form action={initialAction} className="mt-3 flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={account.id} />
          <Button type="submit" variant="outline" className="h-11 bg-white" disabled={initialPending}>
            {initialPending ? "重設中…" : "重設為初始密碼"}
          </Button>
          <p className="text-xs text-muted-foreground">改回共用初始密碼。英文字母不分大小寫，對方需要重新登入。</p>
        </form>
      ) : null}
      {state.error ? <p className="mt-2 text-xs text-destructive">{state.error}</p> : null}
      {state.ok ? <p className="mt-2 text-xs text-[#0f6e6b]">{state.ok}</p> : null}
      {initialState.error ? <p className="mt-2 text-xs text-destructive">{initialState.error}</p> : null}
      {initialState.ok ? <p className="mt-2 text-xs text-[#0f6e6b]">{initialState.ok}</p> : null}
      {self ? null : (
        <div className="mt-3">
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="outline" className="h-9 text-destructive" />}>
              刪除帳號
            </AlertDialogTrigger>
            <AlertDialogContent className="max-w-sm sm:max-w-md">
              <AlertDialogHeader>
                <AlertDialogTitle>刪除 {account.displayName}？</AlertDialogTitle>
                <AlertDialogDescription>
                  {account.clientCount > 0
                    ? `此帳號有 ${account.clientCount} 位客戶。確認後只會刪除這個人的客戶、理賠紀錄、登入工作階段與提醒紀錄，其他夥伴的資料不會動，而且無法復原。`
                    : "此帳號沒有客戶。刪除後會清除這個人的登入工作階段與理賠紀錄，無法復原。"}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <form action={removeAccount}>
                <input type="hidden" name="id" value={account.id} />
                {account.clientCount > 0 ? (
                  <label className="mb-4 flex items-start gap-2 text-sm" htmlFor={`confirm-clients-${account.id}`}>
                    <input
                      id={`confirm-clients-${account.id}`}
                      name="confirmClients"
                      type="checkbox"
                      value="yes"
                      required
                      className="mt-1 size-4"
                    />
                    <span>我確定要刪除這個人，並一併刪除其 {account.clientCount} 位客戶資料。</span>
                  </label>
                ) : null}
                <AlertDialogFooter>
                  <AlertDialogCancel>取消</AlertDialogCancel>
                  <AlertDialogAction type="submit" className="bg-destructive text-white hover:bg-destructive/90">
                    確認刪除
                  </AlertDialogAction>
                </AlertDialogFooter>
              </form>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </article>
  );
}
