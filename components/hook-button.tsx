"use client";

import { useActionState } from "react";
import { sendReminderHook } from "@/lib/actions";
import type { FormState } from "@/lib/types";
import { Button } from "@/components/ui/button";

const initial: FormState = {};

export function HookButton({ clientId, configured }: { clientId: number; configured: boolean }) {
  const [state, action, pending] = useActionState(sendReminderHook, initial);
  return (
    <form action={action} className="grid gap-1">
      <input type="hidden" name="clientId" value={clientId} />
      <Button type="submit" variant="outline" className="h-10 bg-white" disabled={pending}>
        {pending ? "送出中…" : configured ? "送出外部提醒" : "外部提醒未設定"}
      </Button>
      {state.error ? <p className="text-xs text-muted-foreground">{state.error}</p> : null}
      {state.ok ? <p className="text-xs text-[#0f6e6b]">{state.ok}</p> : null}
    </form>
  );
}
