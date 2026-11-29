import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StudyPlanWorkspace } from "@/components/study-plan-workspace";
import { StudyWorkspace } from "@/components/study-workspace";
import { courseHref } from "@/lib/study";

export const metadata: Metadata = { title: "Kế hoạch ôn" };

export default async function StudyPlanPage({ searchParams }: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const { course } = await searchParams;
  if (typeof course === "string" && course) redirect(courseHref(course, "plan"));
  return <StudyWorkspace><StudyPlanWorkspace /></StudyWorkspace>;
}
