"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useAuth } from "@/components/auth-provider";

const navigation = [
  { label: "Hôm nay", href: "/", icon: "today" },
  { label: "Môn học", href: "/dashboard/courses", icon: "courses" },
  { label: "Tiến độ", href: "/dashboard/analytics", icon: "progress" },
] as const;

const paths = {
  today: "M5 3v4m10-4v4M3 8h14M4 5h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3 8 2 2 4-4",
  courses: "M10 5v12m0-12C8 3 5 3 2 4v12c3-1 6-1 8 1 2-2 5-2 8-1V4c-3-1-6-1-8 1Z",
  progress: "m2 15 5-5 4 3 6-7m-5 0h5v5",
};

export function Brand() {
  return (
    <Link href="/" className="inline-flex w-fit items-center gap-2.5 font-bold tracking-tight text-brand">
      <span className="grid size-8 place-items-center rounded-md bg-indigo-50 text-accent"><NavIcon name="courses" /></span>
      NoteWise
    </Link>
  );
}

function NavIcon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0"><path d={paths[name]} /></svg>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const today = pathname === "/" || pathname === "/dashboard";
  const progress = pathname === "/dashboard/analytics";
  const active = today ? "today" : progress ? "progress" : "courses";

  return (
    <div className="min-h-screen md:grid md:grid-cols-[224px_minmax(0,1fr)]">
      <aside className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:justify-start md:border-r md:border-b-0 md:px-3 md:py-5">
        <div className="md:px-3"><Brand /></div>
        <p className="mt-7 hidden px-3 font-label text-[11px] font-medium uppercase tracking-widest text-slate-500 md:block">Luồng ôn tập</p>
        <nav aria-label="Điều hướng chính" className="order-last grid w-full grid-cols-3 gap-1 md:order-none md:grid-cols-1">
          {navigation.map(({ icon, label, href }) => (
            <Link key={href} href={href} aria-current={icon === active ? "page" : undefined}
              className={`flex min-h-10 items-center justify-center gap-2 rounded-md px-2 py-2 font-label text-xs whitespace-nowrap md:justify-start md:px-3 md:text-sm ${icon === active ? "bg-indigo-100 font-bold text-brand" : "text-slate-600 hover:bg-indigo-50 hover:text-brand"}`}>
              <NavIcon name={icon} />{label}
            </Link>
          ))}
        </nav>
        <div className="flex min-w-0 items-center gap-2 md:mt-auto md:w-full md:flex-wrap md:rounded-md md:bg-indigo-50 md:p-3">
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-indigo-200 text-xs font-bold uppercase text-brand">
            {user?.email.slice(0, 1) ?? "N"}
          </span>
          <span title={user?.email} className="hidden min-w-0 flex-1 truncate font-label text-xs font-semibold text-brand md:block">{user?.email}</span>
          <button type="button" onClick={logout} className="min-h-8 rounded-md px-1.5 text-xs font-semibold text-slate-600 hover:bg-indigo-100 md:w-full md:text-left">
            Đăng xuất
          </button>
        </div>
      </aside>
      <main className="mx-auto w-full min-w-0 max-w-[1280px] px-4 py-7 sm:px-7 lg:px-9 lg:py-12">{children}</main>
    </div>
  );
}
