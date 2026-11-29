import type { Metadata } from "next";

import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Đăng ký",
  description: "Tạo tài khoản để ôn từ tài liệu của bạn.",
};

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
