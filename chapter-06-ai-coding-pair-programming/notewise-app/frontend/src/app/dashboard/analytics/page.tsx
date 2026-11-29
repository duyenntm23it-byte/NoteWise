import type { Metadata } from "next";

import { AnalyticsWorkspace } from "@/components/analytics-workspace";

export const metadata: Metadata = {
  title: "Tiến độ",
  description: "Xem kết quả quiz và các phần cần ôn thêm.",
};

export default function DashboardAnalyticsPage() {
  return <AnalyticsWorkspace />;
}
