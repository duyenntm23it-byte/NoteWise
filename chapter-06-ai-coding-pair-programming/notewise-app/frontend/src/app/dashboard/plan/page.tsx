import type { Metadata } from "next";

import { StudyPlanWorkspace } from "@/components/study-plan-workspace";
import { StudyWorkspace } from "@/components/study-workspace";

export const metadata: Metadata = { title: "Study Plan" };

export default async function StudyPlanPage({ searchParams }: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const { course } = await searchParams;
  const courseId = typeof course === "string" ? course : "";
  return <StudyWorkspace><StudyPlanWorkspace key={courseId} initialCourseId={courseId} /></StudyWorkspace>;
}
