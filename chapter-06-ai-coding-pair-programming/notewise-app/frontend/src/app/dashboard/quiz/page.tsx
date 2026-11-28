import type { Metadata } from "next";

import { QuizWorkspace } from "@/components/quiz-workspace";
import type { PracticeTarget } from "@/lib/study";

export const metadata: Metadata = {
  title: "AI Quiz Player",
  description: "Generate and play quizzes grounded in your NoteWise learning materials.",
};

export default async function DashboardQuizPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const page = typeof params.page === "string" ? Number(params.page) : NaN;
  const passage = typeof params.passage === "string" && params.passage.length
    ? Number(params.passage) : NaN;
  const pageNumber = Number.isSafeInteger(page) && page > 0 ? page : null;
  const chunkIndex = Number.isSafeInteger(passage) && passage >= 0 ? passage : null;
  const practice: PracticeTarget | undefined = typeof params.document === "string" &&
    (pageNumber !== null) !== (chunkIndex !== null) ? {
      document_id: params.document,
      page_number: pageNumber,
      chunk_index: chunkIndex,
      course_id: typeof params.course === "string" ? params.course : undefined,
    } : undefined;

  const documentId = typeof params.document === "string" ? params.document : undefined;
  const courseId = typeof params.course === "string" ? params.course : undefined;
  return <QuizWorkspace practice={practice} documentId={documentId} courseId={courseId} />;
}
