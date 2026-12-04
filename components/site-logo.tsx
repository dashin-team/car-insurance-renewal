import { cn } from "@/lib/utils";

function Mark({ className, labelled = false }: { className?: string; labelled?: boolean }) {
  return (
    <img
      src="/icon.svg"
      alt={labelled ? "車險小管家" : ""}
      width={512}
      height={512}
      className={cn("aspect-square object-contain", className)}
    />
  );
}

export function SiteLogo({
  variant = "lockup",
  tone = "navy",
  className,
}: {
  variant?: "lockup" | "bar" | "mark";
  tone?: "navy" | "light";
  className?: string;
}) {
  if (variant === "mark") {
    return <Mark labelled className={className} />;
  }
  const light = tone === "light";
  if (variant === "bar") {
    return (
      <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
        <Mark className="size-10 shrink-0 sm:size-11" />
        <span className={cn("font-semibold tracking-wide", light ? "text-[#f4efe6]" : "text-[#0f2340]")}>
          車險小管家
        </span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex flex-col items-center gap-3", className)}>
      <Mark className="size-20 sm:size-24" />
      <span className={cn("text-xl font-semibold tracking-wide sm:text-2xl", light ? "text-[#f4efe6]" : "text-[#0f2340]")}>
        車險小管家
      </span>
    </span>
  );
}
