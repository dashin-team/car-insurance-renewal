import Link from "next/link";

export function AuthFrame({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-[#13262f] text-[#f6f1e6] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div>
          <p className="text-xs tracking-[0.22em] text-[#c4a265]">FUBON · 南恩通訊處</p>
          <h2 className="mt-6 max-w-md text-4xl leading-tight font-semibold">車險到期，不要等到客戶先想起。</h2>
          <p className="mt-4 max-w-md text-sm leading-7 text-[#f6f1e6]/75">
            每位夥伴只看得到自己的客戶。依到期日排列保單，並在 60、30、7 天前留下站內提醒。
          </p>
        </div>
        <ul className="max-w-md space-y-3 text-sm text-[#f6f1e6]/85">
          <li className="border-t border-white/15 pt-3">車牌、保期、強制險與任意險備註放在同一本客戶簿。</li>
          <li className="border-t border-white/15 pt-3">一鍵複製可編輯的 LINE 續保訊息。</li>
          <li className="border-t border-white/15 pt-3">CSV 匯入既有名單，資料存在伺服器上的資料庫。</li>
        </ul>
      </section>
      <section className="flex flex-col bg-[#f3efe6] px-5 py-8 sm:px-8">
        <Link href="/login" className="flex items-center gap-2 lg:hidden">
          <span className="grid size-9 place-items-center rounded-lg bg-[#13262f] text-sm font-bold text-[#c4a265]">
            續
          </span>
          <span>
            <span className="block text-sm font-semibold">車險續保通知</span>
            <span className="block text-xs text-muted-foreground">南恩通訊處 · 富邦產險</span>
          </span>
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{subtitle}</p>
          <div className="mt-6 rounded-2xl border bg-card p-5 shadow-sm">{children}</div>
          <div className="mt-4 text-sm text-muted-foreground">{footer}</div>
        </div>
      </section>
    </div>
  );
}
