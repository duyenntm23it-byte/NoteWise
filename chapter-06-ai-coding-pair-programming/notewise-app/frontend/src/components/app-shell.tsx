"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { getGuestToken, requestGuestSave, useAuth } from "@/components/auth-provider";

const navigation = [
  { label: "Hôm nay", href: "/", icon: "today" },
  { label: "Môn học", href: "/dashboard/courses", icon: "courses" },
  { label: "Tài liệu", href: "/dashboard/materials", icon: "materials" },
  { label: "Hỏi đáp AI", href: "/dashboard/chat", icon: "chat" },
  { label: "Kho đề", href: "/dashboard/quiz", icon: "quiz" },
  { label: "Tiến độ", href: "/dashboard/analytics", icon: "progress" },
] as const;

const paths = {
  today: "M5 3v4m10-4v4M3 8h14M4 5h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3 8 2 2 4-4",
  courses: "M10 5v12m0-12C8 3 5 3 2 4v12c3-1 6-1 8 1 2-2 5-2 8-1V4c-3-1-6-1-8 1Z",
  materials: "M4 3h8l4 4v10H4V3Zm8 0v5h4M7 11h6m-6 3h6",
  chat: "M3 4h14v10H8l-4 3v-3H3V4Zm4 4h6m-6 3h4",
  quiz: "M5 3h10v14H5V3Zm3 4h4m-4 3h4m-4 3h4",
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
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    setCollapsed(sessionStorage.getItem("notewise.sidebar.collapsed") === "1");
  }, []);
  function toggleSidebar() {
    sessionStorage.setItem("notewise.sidebar.collapsed", collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  }
  const active = pathname === "/dashboard" ? "/" : pathname;

  return (
    <div className={`min-h-screen md:grid ${collapsed ? "md:grid-cols-[72px_minmax(0,1fr)]" : "md:grid-cols-[224px_minmax(0,1fr)]"}`}>
      <aside className="flex flex-wrap items-center justify-between gap-3 border-b border-line sidebar-surface px-4 py-3 pr-24 md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:justify-start md:border-r md:border-b-0 md:px-3 md:py-5 md:pr-3">
        <div className={`flex items-center gap-2 ${collapsed ? "md:justify-center" : "md:justify-between"}`}>
          <div className={collapsed ? "md:hidden" : ""}><Brand /></div>
          <button type="button" aria-expanded={!collapsed} aria-controls="desktop-navigation"
            aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            title={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            className="hidden size-9 rounded-md border border-line text-brand hover:bg-indigo-50 md:block"
            onClick={toggleSidebar}>{collapsed ? "»" : "«"}</button>
          <button type="button" aria-expanded={mobileOpen} aria-controls="desktop-navigation"
            className="rounded-md border border-line px-3 py-1.5 text-sm font-semibold text-brand md:hidden"
            onClick={() => setMobileOpen((value) => !value)}>{mobileOpen ? "Đóng menu" : "Menu"}</button>
        </div>
        <p className={`mt-7 hidden px-3 font-label text-[11px] font-medium uppercase tracking-widest text-slate-500 ${collapsed ? "" : "md:block"}`}>Luồng ôn tập</p>
        <nav id="desktop-navigation" aria-label="Điều hướng chính" className={`order-last w-[calc(100%+5rem)] shrink-0 grid-cols-3 gap-1 md:order-none md:grid md:w-full md:grid-cols-1 ${mobileOpen ? "grid" : "hidden"}`}>
          {navigation.map(({ icon, label, href }) => (
            <Link key={href} href={href} title={label} onClick={() => setMobileOpen(false)} aria-current={href === active ? "page" : undefined}
              className={`sidebar-link flex min-h-10 items-center justify-center gap-2 rounded-md px-2 py-2 font-label text-xs whitespace-nowrap md:text-sm ${collapsed ? "" : "md:justify-start md:px-3"}`}>
              <NavIcon name={icon} /><span className={collapsed ? "md:sr-only" : ""}>{label}</span>
            </Link>
          ))}
        </nav>
        {!user ? (
          <Link href="/login" onClick={() => { if (getGuestToken()) requestGuestSave(); }}
            className="rounded-md bg-indigo-50 px-3 py-2 text-sm font-semibold text-brand md:mt-auto">
            {getGuestToken() && !collapsed ? "Đăng nhập để lưu" : "Đăng nhập"}
          </Link>
        ) : <div className={`flex min-w-0 items-center gap-2 ${collapsed ? "md:hidden" : ""} md:mt-auto md:w-full md:flex-wrap md:rounded-md md:bg-indigo-50 md:p-3`}>
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-indigo-200 text-xs font-bold uppercase text-brand">
            {user?.email.slice(0, 1) ?? "N"}
          </span>
          <span title={user?.email} className="hidden min-w-0 flex-1 truncate font-label text-xs font-semibold text-brand md:block">{user?.email}</span>
          <button type="button" onClick={logout} className="min-h-8 rounded-md px-1.5 text-xs font-semibold text-slate-600 hover:bg-indigo-100 md:w-full md:text-left">
            Đăng xuất
          </button>
        </div>}
      </aside>
      <main className="mx-auto w-full min-w-0 max-w-[1536px] px-4 py-7 sm:px-7 lg:px-9 lg:py-12">{children}</main>
    </div>
  );
}
