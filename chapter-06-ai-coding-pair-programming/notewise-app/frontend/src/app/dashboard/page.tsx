import type { Metadata } from "next";

import { HomeWorkspace } from "@/components/home-workspace";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your personal NoteWise learning workspace and study tools.",
};

export default function DashboardPage() {
  return <HomeWorkspace requireAccount />;
}
