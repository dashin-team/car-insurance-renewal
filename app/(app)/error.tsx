"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-2xl border bg-card p-6">
      <h1 className="text-lg font-semibold">這個畫面暫時讀取不到</h1>
      <p className="mt-2 text-sm text-muted-foreground">資料還在，請再試一次。若一直出現，請重新登入。</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 h-10 rounded-lg bg-primary px-4 text-sm text-primary-foreground"
      >
        再試一次
      </button>
    </div>
  );
}
