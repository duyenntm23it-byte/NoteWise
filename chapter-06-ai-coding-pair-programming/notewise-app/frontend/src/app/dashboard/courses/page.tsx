import type { Metadata } from "next";

import { CourseWorkspace } from "@/components/course-workspace";
import { StudyWorkspace } from "@/components/study-workspace";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage({ searchParams }: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const { course } = await searchParams;
  const courseId = typeof course === "string" ? course : "";
  return <StudyWorkspace><CourseWorkspace key={courseId} initialCourseId={courseId} /></StudyWorkspace>;
}
