import type { Metadata } from "next";

import { CourseWorkspace } from "@/components/course-workspace";
import { StudyWorkspace } from "@/components/study-workspace";

export const metadata: Metadata = { title: "Môn học" };

export default async function CoursesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { course, tab, focus, returnTo, new: create } = await searchParams;
  const courseId = typeof course === "string" ? course : "";
  return (
    <StudyWorkspace>
      <CourseWorkspace key={courseId || (create === "1" ? "create" : "list")} courseId={courseId} tab={tab === "plan" || tab === "progress" ? tab : "materials"}
        focus={typeof focus === "string" ? focus : undefined} create={create === "1"} returnToGuestSave={returnTo === "save"} />
    </StudyWorkspace>
  );
}
