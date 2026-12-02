"use client";

import { useActionState } from "react";
import { login } from "@/lib/actions";
import type { FormState } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, controlClass } from "@/components/field";

const initial: FormState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(login, initial);
  return (
    <form action={action} className="grid gap-4">
      <Field label="帳號" htmlFor="username" error={state.fieldErrors?.username}>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          required
          className={controlClass}
          defaultValue={state.username ?? ""}
          key={state.username ?? "username"}
          aria-invalid={Boolean(state.fieldErrors?.username)}
        />
      </Field>
      <Field label="密碼" htmlFor="password" error={state.fieldErrors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={controlClass}
        />
      </Field>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" className="h-11" disabled={pending}>
        {pending ? "登入中…" : "登入"}
      </Button>
    </form>
  );
}
