import { cn } from "@/lib/utils";

export function SiteLogo({ className }: { className?: string }) {
  return (
    <img
      src="/chexian-xiaoguanjia.webp"
      alt="車險小管家"
      width={1200}
      height={381}
      className={cn("w-auto max-w-full object-contain", className)}
    />
  );
}
