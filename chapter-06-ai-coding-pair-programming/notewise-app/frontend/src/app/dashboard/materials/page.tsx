import type { Metadata } from "next";

import { MaterialsHub } from "@/components/materials-hub";

export const metadata: Metadata = {
  title: "Material Hub",
  description: "Upload and manage your NoteWise learning materials.",
};

export default async function DashboardMaterialsPage({ searchParams }: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const { course } = await searchParams;
  return <MaterialsHub courseId={typeof course === "string" ? course : undefined} />;
}
