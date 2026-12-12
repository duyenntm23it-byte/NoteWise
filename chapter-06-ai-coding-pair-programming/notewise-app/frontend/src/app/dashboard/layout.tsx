import { GuestAccess } from "@/components/guest-access";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <GuestAccess>{children}</GuestAccess>;
}
