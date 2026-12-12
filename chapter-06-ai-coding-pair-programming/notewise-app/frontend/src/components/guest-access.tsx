"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { getGuestToken, requestGuestSave, startGuest, useAuth } from "@/components/auth-provider";
import { buttonClass, panelClass } from "@/lib/study";

const guestPages = new Set(["/dashboard/materials", "/dashboard/chat", "/dashboard/quiz"]);

export function GuestAccess({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { user, isLoading, sessionError } = useAuth();
  const [guestReady, setGuestReady] = useState(false);
  const [error, setError] = useState(false);
  const allowed = guestPages.has(path);

  useEffect(() => {
    if (isLoading || user || !allowed || error || guestReady) return;
    let active = true;
    startGuest().then(() => {
      if (active) setGuestReady(true);
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, [isLoading, user, allowed, error, guestReady]);

  if (user || path === "/dashboard") return children;
  if (!isLoading && allowed && guestReady && getGuestToken()) return children;
  if (isLoading || (allowed && !error)) return <AppShell><p role="status">Đang mở khu vực học tập…</p></AppShell>;

  return (
    <AppShell>
      <section className={`p-6 ${panelClass}`}>
        <h1 className="text-xl font-bold">{allowed ? "Không thể mở phiên khách" : "Đăng nhập để tiếp tục"}</h1>
        {sessionError && <p role="alert" className="mt-2">{sessionError}</p>}
        <div className="mt-4 flex flex-wrap gap-4">
          <Link href="/login" className={buttonClass} onClick={() => { if (getGuestToken()) requestGuestSave(); }}>Đăng nhập</Link>
          {allowed && <button type="button" className="font-semibold text-brand" onClick={() => setError(false)}>Thử lại</button>}
        </div>
      </section>
    </AppShell>
  );
}
