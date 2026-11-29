import type { Metadata } from "next";

import { MaterialsHub } from "@/components/materials-hub";

export const metadata: Metadata = {
  title: "Kho tài liệu",
  description: "Tải lên và quản lý tài liệu NoteWise.",
};

export default async function DashboardMaterialsPage({ searchParams }: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const { course } = await searchParams;
  return <MaterialsHub courseId={typeof course === "string" ? course : undefined} />;
}
