"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/components/auth-provider";
import { AppShell, Brand } from "@/components/app-shell";
import { TodayWorkspace } from "@/components/today-workspace";
import { buttonClass } from "@/lib/study";

export function HomeWorkspace({ requireAccount = false }: { requireAccount?: boolean }) {
  const router = useRouter();
  const { user, isLoading, sessionError } = useAuth();

  useEffect(() => {
    if (requireAccount && !isLoading && !user && !sessionError) {
      router.replace("/login");
    }
  }, [isLoading, requireAccount, router, sessionError, user]);

  if (!user) {
    if (!requireAccount && !isLoading) {
      return (
        <main lang="vi" className="grid min-h-screen place-items-center bg-paper px-5 py-12">
          <section className="w-full max-w-4xl rounded-lg border border-line border-t-4 border-t-accent bg-white p-6 sm:p-14">
            <Brand />
            <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
              Ôn thi từ tài liệu của bạn
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
              Hỏi đáp có trích dẫn, luyện phần còn yếu và xem nên ôn gì hôm nay.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/login" className={buttonClass}>
                Đăng nhập
              </Link>
              <Link href="/register" className="px-2 py-3 font-semibold text-slate-600">Đăng ký</Link>
            </div>
          </section>
        </main>
      );
    }
    if (sessionError) {
      return (
        <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
          <section
            role="alert"
            className="max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm"
          >
            <h1 className="text-xl font-semibold text-ink">Không thể khôi phục phiên</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">{sessionError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Thử lại
            </button>
          </section>
        </main>
      );
    }
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50">
        <p className="text-sm font-medium text-slate-500" role="status">
          Đang mở khu vực học tập…
        </p>
      </main>
    );
  }

  return <AppShell><TodayWorkspace key={user.id} /></AppShell>;
}
