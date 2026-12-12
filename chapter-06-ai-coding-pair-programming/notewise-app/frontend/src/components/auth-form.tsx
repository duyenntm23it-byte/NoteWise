"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { Brand } from "@/components/app-shell";
import { afterLoginHref, useAuth } from "@/components/auth-provider";
import { buttonClass, inputClass, linkClass, panelClass, titleClass } from "@/lib/study";

type AuthMode = "login" | "register";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const { user, isLoading, login, register } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegister = mode === "register";

  useEffect(() => {
    if (!isLoading && user) router.replace(afterLoginHref());
  }, [isLoading, router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      if (isRegister) {
        await register(email.trim(), password);
        router.replace("/login");
      } else {
        await login(email.trim(), password);
        router.replace(afterLoginHref());
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể thực hiện yêu cầu. Hãy thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5"><Brand /></div>
        <section className={`border-t-4 border-t-accent p-5 sm:p-8 ${panelClass}`}>
          <h1 className={titleClass}>{isRegister ? "Tạo tài khoản" : "Đăng nhập"}</h1>
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <label className="grid gap-2 text-sm font-medium" htmlFor="email">
              Email
              <input id="email" name="email" type="email" autoComplete="email" required maxLength={320}
                value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
            </label>
            <div>
              <label className="grid gap-2 text-sm font-medium" htmlFor="password">
                Mật khẩu
                <input id="password" name="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"}
                  required minLength={isRegister ? 6 : undefined} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)}
                  aria-describedby={isRegister ? "password-help" : undefined} className={inputClass} />
              </label>
              {isRegister && <p className="mt-2 text-xs text-slate-600" id="password-help">Dùng ít nhất 6 ký tự.</p>}
            </div>
            {error && <p role="alert" className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
            <button type="submit" disabled={isSubmitting || isLoading}
              className={`${buttonClass} w-full`}>
              {isSubmitting ? "Đang xử lý…" : isRegister ? "Tạo tài khoản" : "Đăng nhập"}
            </button>
          </form>
          <p className="mt-6 text-sm text-slate-600">
            {isRegister ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
            <Link href={isRegister ? "/login" : "/register"} className={linkClass}>{isRegister ? "Đăng nhập" : "Đăng ký"}</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
