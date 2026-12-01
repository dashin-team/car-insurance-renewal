"use client";

import { useActionState } from "react";
import { Upload } from "lucide-react";
import { importClients } from "@/lib/actions";
import type { FormState } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const initial: FormState = {};

export function ImportCsvDialog() {
  const [state, action, pending] = useActionState(importClients, initial);
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" className="h-10 bg-white" />}>
        <Upload />
        匯入
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>匯入客戶 CSV</DialogTitle>
          <DialogDescription>
            會新增到你的名單，不會覆蓋既有客戶。標題列需包含客戶姓名、車牌、到期日。
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-3">
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            className="block w-full text-sm file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:text-sm"
          />
          <a href="/sample-clients.csv" className="text-sm text-primary underline-offset-4 hover:underline">
            下載範例 CSV
          </a>
          {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
          {state.ok ? <p className="text-sm text-[#0f6e6b]">{state.ok}</p> : null}
          {state.skipped && state.skipped.length > 0 ? (
            <ul className="max-h-40 space-y-1 overflow-auto text-xs text-muted-foreground">
              {state.skipped.map((item, index) => (
                <li key={`${item.line}-${index}`}>
                  {item.line > 0 ? `第 ${item.line} 列：` : ""}
                  {item.message}
                </li>
              ))}
            </ul>
          ) : null}
          <Button type="submit" className="h-10" disabled={pending}>
            {pending ? "匯入中…" : "開始匯入"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
