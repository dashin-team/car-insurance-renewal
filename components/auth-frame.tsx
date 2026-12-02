import { SiteLogo } from "@/components/site-logo";

export function AuthFrame({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#f3efe6] px-5 py-8 sm:px-8">
      <div className="mx-auto my-auto w-full max-w-md py-4">
        <div className="mb-8 flex justify-center">
          <SiteLogo className="h-auto w-[min(100%,19rem)]" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{subtitle}</p> : null}
        <div className="mt-6 rounded-2xl border bg-card p-5 shadow-sm">{children}</div>
        {footer ? <div className="mt-4 text-sm text-muted-foreground">{footer}</div> : null}
      </div>
    </div>
  );
}
