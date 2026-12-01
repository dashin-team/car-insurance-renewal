import Link from "next/link";
import { ClientForm } from "@/components/client-form";

export const metadata = { title: "新增客戶" };

export default function NewClientPage() {
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div>
        <Link href="/clients" className="text-sm text-muted-foreground hover:text-foreground">
          ← 返回客戶名單
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">新增車險客戶</h1>
        <p className="mt-1 text-sm text-muted-foreground">這筆資料只會出現在你的帳號。</p>
      </div>
      <div className="rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <ClientForm />
      </div>
    </div>
  );
}
