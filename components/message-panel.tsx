"use client";

import { useState } from "react";
import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { Textarea } from "@/components/ui/textarea";

export function MessagePanel({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">續保訊息</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            已套用你的範本。這次要改用詞可以直接改下面的文字，不會影響範本。
          </p>
        </div>
        <Link href="/settings" className="shrink-0 text-xs text-primary underline-offset-4 hover:underline">
          編輯範本
        </Link>
      </div>
      <div className="mt-4 rounded-2xl bg-[#e7efe8] p-3 sm:p-4">
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label="續保訊息內容"
          className="min-h-64 border-0 bg-white text-[15px] leading-7 shadow-sm md:text-[15px]"
        />
        <p className="mt-2 text-right text-[11px] text-[#3d5248]">可直接貼到 LINE</p>
      </div>
      <CopyButton text={text} className="mt-3 h-11 w-full bg-white sm:w-auto" />
    </section>
  );
}
