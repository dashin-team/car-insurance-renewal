import { BUCKET_META, type Bucket } from "@/lib/constants";
import { daysLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function ExpiryBadge({ bucket, days }: { bucket: Bucket; days: number }) {
  const meta = BUCKET_META[bucket];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        meta.badge,
      )}
    >
      {daysLabel(days)}
    </span>
  );
}
