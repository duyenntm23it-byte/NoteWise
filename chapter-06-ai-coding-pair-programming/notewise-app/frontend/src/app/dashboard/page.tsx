import type { Metadata } from "next";

import { HomeWorkspace } from "@/components/home-workspace";

export const metadata: Metadata = {
  title: "Hôm nay",
  description: "Xem phần nên ôn hôm nay.",
};

export default function DashboardPage() {
  return <HomeWorkspace requireAccount />;
}
