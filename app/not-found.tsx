import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <p className="text-xs tracking-[0.18em] text-[#a6843d]">車險續保通知</p>
      <h1 className="mt-2 text-2xl font-semibold">找不到這個頁面</h1>
      <p className="mt-2 text-sm text-muted-foreground">連結可能已失效，或這筆資料不在你的客戶名單裡。</p>
      <Link href="/" className="mt-5 text-sm font-medium text-primary underline-offset-4 hover:underline">
        回到續保總覽
      </Link>
    </div>
  );
}
