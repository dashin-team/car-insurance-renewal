import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { LoginForm } from "@/components/auth-forms";
import { getCurrentUser, signupAllowed } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "登入" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  const allowSignup = signupAllowed();
  return (
    <AuthFrame
      title="夥伴登入"
      subtitle="使用管理員發給你的帳號與密碼。登入後只會看到自己的客戶。"
      footer={
        allowSignup ? (
          <p>
            還沒有帳號？{" "}
            <Link href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
              建立夥伴帳號
            </Link>
          </p>
        ) : (
          <p>需要帳號請聯絡管理員。</p>
        )
      }
    >
      <LoginForm />
    </AuthFrame>
  );
}
