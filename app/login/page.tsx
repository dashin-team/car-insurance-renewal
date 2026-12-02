import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { LoginForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: { absolute: "車險小管家" } };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <AuthFrame
      title="夥伴登入"
      footer={<p>需要帳號請聯絡管理員。</p>}
    >
      <LoginForm />
    </AuthFrame>
  );
}
