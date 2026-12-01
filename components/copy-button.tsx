"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

export function CopyButton({
  text,
  label = "複製續保訊息",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [done, setDone] = useState(false);

  return (
    <Button
      type="button"
      variant="outline"
      className={cn("h-10 bg-white", className)}
      onClick={async () => {
        await writeClipboard(text);
        setDone(true);
        window.setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? <Check /> : <Copy />}
      {done ? "已複製" : label}
    </Button>
  );
}
