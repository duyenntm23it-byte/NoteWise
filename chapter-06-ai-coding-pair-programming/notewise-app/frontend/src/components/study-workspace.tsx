"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";

export function StudyWorkspace({ children }: { children: ReactNode }) {
  const { user, isLoading, sessionError } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!user && !isLoading && !sessionError) router.replace("/login");
  }, [user, isLoading, sessionError, router]);

  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        {sessionError ? (
          <div role="alert">{sessionError} <Link className="text-brand underline" href="/login">Đăng nhập</Link></div>
        ) : <p role="status">Đang mở khu vực học tập…</p>}
      </main>
    );
  }
  return <AppShell>{children}</AppShell>;
}
