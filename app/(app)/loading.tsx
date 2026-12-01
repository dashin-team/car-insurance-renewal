export default function Loading() {
  return (
    <div className="grid gap-4" aria-live="polite">
      <div className="h-28 animate-pulse rounded-2xl bg-[#13262f]/10" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-2xl bg-white/70" />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">正在讀取你的客戶資料…</p>
    </div>
  );
}
