"use client";

import { useActionState } from "react";
import { createAccount, removeAccount, resetAccountPassword, setAccountRole } from "@/lib/actions";
import type { AccountRow, FormState } from "@/lib/types";
import { formatTaipeiDateTime } from "@/lib/dates";
import { roleLabel } from "@/lib/format";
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
        <Field label="初始密碼" htmlFor="password" error={state.fieldErrors?.password} hint="請另外告知對方，並請對方登入後更換。">
          <Input id="password" name="password" type="password" required className={controlClass} autoComplete="new-password" />
        </Field>
        <Field label="角色" htmlFor="role" error={state.fieldErrors?.role}>
          <select id="role" name="role" defaultValue="agent" className="h-11 w-full rounded-lg border bg-white px-3 text-sm">
            <option value="agent">夥伴</option>
            <option value="admin">管理員</option>
          </select>
        </Field>
      </div>
      {state.ok ? <p className="text-sm text-[#0f6e6b]">{state.ok}</p> : null}
      <Button type="submit" className="h-10 w-fit" disabled={pending}>
        {pending ? "建立中…" : "建立帳號"}
      </Button>
    </form>
  );
}

export function AccountCard({ account, self }: { account: AccountRow; self: boolean }) {
  const [state, action, pending] = useActionState(resetAccountPassword, initial);
  return (
    <article className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">
            {account.displayName}
            {self ? <span className="ml-2 text-xs text-muted-foreground">（你）</span> : null}
          </h3>
          <p className="text-sm text-muted-foreground">
            {account.username} · {roleLabel(account.role)} · {account.clientCount} 位客戶
          </p>
          <p className="text-xs text-muted-foreground">建立於 {formatTaipeiDateTime(account.createdAt)}</p>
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
      <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={account.id} />
        <Field label="重設密碼" htmlFor={`password-${account.id}`}>
          <Input id={`password-${account.id}`} name="password" type="password" required minLength={8} className={`${controlClass} w-48`} autoComplete="new-password" />
        </Field>
        <Button type="submit" variant="outline" className="h-11 bg-white" disabled={pending}>
          {pending ? "更新中…" : "重設"}
        </Button>
      </form>
      {state.error ? <p className="mt-2 text-xs text-destructive">{state.error}</p> : null}
      {state.ok ? <p className="mt-2 text-xs text-[#0f6e6b]">{state.ok}</p> : null}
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
                  這個帳號的 {account.clientCount} 筆客戶資料會一併刪除。你看不到那些客戶內容，刪除後也無法復原。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <form action={removeAccount}>
                  <input type="hidden" name="id" value={account.id} />
                  <AlertDialogAction type="submit" className="bg-destructive text-white hover:bg-destructive/90">
                    確認刪除
                  </AlertDialogAction>
                </form>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </article>
  );
}
