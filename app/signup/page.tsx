import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { SignupForm } from "@/components/auth-forms";
import { getCurrentUser, signupAllowed } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "建立帳號" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/");
  if (!signupAllowed()) {
    return (
      <AuthFrame
        title="未開放註冊"
        subtitle="請聯絡南恩通訊處的管理員建立帳號。"
        footer={
          <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            返回登入
          </Link>
        }
      >
        <p className="text-sm leading-6">管理員可在「人員管理」新增人員，並設定初始密碼與是否可以登入。</p>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame
      title="建立夥伴帳號"
      subtitle="註冊後即可建立自己的車險客戶名單。你看不到其他夥伴的客戶。"
      footer={
        <p>
          已經有帳號？{" "}
          <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            返回登入
          </Link>
        </p>
      }
    >
      <SignupForm />
    </AuthFrame>
  );
}
