"use client";

import { useActionState } from "react";
import { saveClient } from "@/lib/actions";
import { INSURERS } from "@/lib/constants";
import type { ClientRecord, FormState } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, controlClass } from "@/components/field";

const initial: FormState = {};

export function ClientForm({ client }: { client?: ClientRecord }) {
  const [state, action, pending] = useActionState(saveClient, initial);
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4">
      {client ? <input type="hidden" name="id" value={client.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="客戶姓名" htmlFor="name" error={errors.name}>
          <Input id="name" name="name" required defaultValue={client?.name} className={controlClass} autoComplete="name" />
        </Field>
        <Field label="電話或 LINE" htmlFor="contact" error={errors.contact} hint="可寫電話、LINE ID 或兩者。">
          <Input id="contact" name="contact" defaultValue={client?.contact} className={controlClass} />
        </Field>
        <Field label="車牌" htmlFor="plate" error={errors.plate}>
          <Input id="plate" name="plate" required defaultValue={client?.plate} className={`${controlClass} uppercase`} autoCapitalize="characters" />
        </Field>
        <Field label="車型" htmlFor="carModel" error={errors.carModel}>
          <Input id="carModel" name="carModel" defaultValue={client?.carModel} className={controlClass} placeholder="例如 Toyota Corolla Cross" />
        </Field>
        <Field label="保險公司" htmlFor="insurer" error={errors.insurer}>
          <Input id="insurer" name="insurer" list="insurers" defaultValue={client?.insurer} className={controlClass} placeholder="可從建議名單選擇" />
          <datalist id="insurers">
            {INSURERS.map((insurer) => (
              <option key={insurer} value={insurer} />
            ))}
          </datalist>
        </Field>
        <Field label="保單號碼" htmlFor="policyNumber" error={errors.policyNumber}>
          <Input id="policyNumber" name="policyNumber" defaultValue={client?.policyNumber} className={controlClass} />
        </Field>
        <Field label="起保日" htmlFor="policyStart" error={errors.policyStart}>
          <Input id="policyStart" name="policyStart" type="date" defaultValue={client?.policyStart ?? ""} className={controlClass} />
        </Field>
        <Field label="到期日" htmlFor="policyEnd" error={errors.policyEnd}>
          <Input id="policyEnd" name="policyEnd" type="date" required defaultValue={client?.policyEnd} className={controlClass} />
        </Field>
        <Field label="保費（新臺幣）" htmlFor="premium" error={errors.premium}>
          <Input id="premium" name="premium" inputMode="numeric" defaultValue={client?.premium ?? ""} className={controlClass} placeholder="18600" />
        </Field>
      </div>
      <Field label="保障內容" htmlFor="coverageNotes" error={errors.coverageNotes} hint="例如強制險、第三人責任、車體險乙式、乘客險。">
        <Textarea
          id="coverageNotes"
          name="coverageNotes"
          defaultValue={client?.coverageNotes}
          className="min-h-28 bg-white md:text-base"
        />
      </Field>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11 px-5" disabled={pending}>
          {pending ? "儲存中…" : client ? "儲存變更" : "新增客戶"}
        </Button>
      </div>
    </form>
  );
}
