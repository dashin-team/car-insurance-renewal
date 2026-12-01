"use client";

import { useRouter } from "next/navigation";

export function MonthSelect({
  month,
  bucket,
  months,
}: {
  month: string;
  bucket: string;
  months: { value: string; label: string }[];
}) {
  const router = useRouter();
  return (
    <label className="grid gap-1 text-xs font-medium text-muted-foreground">
      到期月份
      <select
        className="h-10 rounded-lg border bg-white px-3 text-sm text-foreground"
        value={month}
        onChange={(event) => {
          const params = new URLSearchParams();
          if (event.target.value) params.set("month", event.target.value);
          if (bucket) params.set("bucket", bucket);
          const query = params.toString();
          router.push(query ? `/?${query}` : "/");
        }}
      >
        <option value="">全部月份</option>
        {months.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
