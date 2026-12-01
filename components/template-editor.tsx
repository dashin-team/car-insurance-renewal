"use client";

import { useRef, useState } from "react";
import { useActionState } from "react";
import { saveTemplate } from "@/lib/actions";
import { DEFAULT_TEMPLATE, SAMPLE_VARS, TEMPLATE_VARIABLES, renderTemplate } from "@/lib/template";
import type { FormState } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const initial: FormState = {};

export function TemplateEditor({
  template,
  agentName,
}: {
  template: string;
  agentName: string;
}) {
  const [state, action, pending] = useActionState(saveTemplate, initial);
  const [value, setValue] = useState(template);
  const previewVars = { ...SAMPLE_VARS, agent: agentName };
  const ref = useRef<HTMLTextAreaElement>(null);

  function insert(token: string) {
    const element = ref.current;
    const start = element?.selectionStart ?? value.length;
    const end = element?.selectionEnd ?? value.length;
    const next = `${value.slice(0, start)}${token}${value.slice(end)}`;
    setValue(next);
    requestAnimationFrame(() => {
      element?.focus();
      const cursor = start + token.length;
      element?.setSelectionRange(cursor, cursor);
    });
  }

  return (
    <form action={action} className="grid gap-3">
      <div className="flex flex-wrap gap-1.5">
        {TEMPLATE_VARIABLES.map((item) => (
          <button
            key={item.token}
            type="button"
            onClick={() => insert(item.token)}
            className="rounded-full border bg-white px-2.5 py-1 text-xs hover:bg-secondary"
          >
            {item.label}
          </button>
        ))}
      </div>
      <Textarea
        ref={ref}
        name="template"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-label="續保訊息範本"
        className="min-h-56 bg-white text-[15px] leading-7 md:text-[15px]"
      />
      <p className="text-xs text-muted-foreground tabular">{value.length} / 2000</p>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-[#0f6e6b]">{state.ok}</p> : null}
      <div className="rounded-xl bg-[#e7efe8] p-3">
        <p className="mb-2 text-xs text-[#3d5248]">預覽（範例客戶）</p>
        <p className="rounded-xl bg-white p-3 text-sm leading-7 whitespace-pre-wrap">
          {renderTemplate(value, previewVars)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? "儲存中…" : "儲存範本"}
        </Button>
        <Button type="button" variant="outline" className="h-10 bg-white" onClick={() => setValue(DEFAULT_TEMPLATE)}>
          還原預設
        </Button>
      </div>
    </form>
  );
}
