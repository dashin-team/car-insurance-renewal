"use client";

import { useActionState } from "react";
import { savePassword, saveProfile } from "@/lib/actions";
import type { FormState } from "@/lib/types";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, controlClass } from "@/components/field";

const initial: FormState = {};

export function ProfileForm({ displayName }: { displayName: string }) {
  const [state, action, pending] = useActionState(saveProfile, initial);
  return (
    <form action={action} className="grid gap-3">
      <Field label="顯示名稱" htmlFor="displayName" error={state.fieldErrors?.displayName} hint="登入後顯示在選單上的名字。">
        <Input id="displayName" name="displayName" defaultValue={displayName} required className={controlClass} />
      </Field>
      {state.ok ? <p className="text-sm text-[#0f6e6b]">{state.ok}</p> : null}
      <Button type="submit" className="h-10 w-fit" disabled={pending}>
        {pending ? "儲存中…" : "儲存名稱"}
      </Button>
    </form>
  );
}

export function PasswordForm({ admin = false }: { admin?: boolean }) {
  const [state, action, pending] = useActionState(savePassword, initial);
  return (
    <form action={action} className="grid gap-3">
      <Field label="目前密碼" htmlFor="current" error={state.fieldErrors?.current}>
        <PasswordInput id="current" name="current" autoComplete="current-password" required />
      </Field>
      <Field
        label="新密碼"
        htmlFor="next"
        error={state.fieldErrors?.next}
        hint={admin ? "管理員可設定 1–72 個字元。" : "需為 8–72 個字元。"}
      >
        <PasswordInput id="next" name="next" autoComplete="new-password" required />
      </Field>
      <Field label="確認新密碼" htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
      </Field>
      {state.ok ? <p className="text-sm text-[#0f6e6b]">{state.ok}</p> : null}
      <Button type="submit" className="h-10 w-fit" disabled={pending}>
        {pending ? "更新中…" : "更新密碼"}
      </Button>
    </form>
  );
}
