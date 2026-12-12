import type { Metadata } from "next";

import { QuizWorkspace } from "@/components/quiz-workspace";
import type { PracticeTarget } from "@/lib/study";

export const metadata: Metadata = {
  title: "Quiz",
  description: "Tạo quiz và luyện tập từ tài liệu NoteWise.",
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
  const reviewId = typeof params.review === "string" ? params.review : undefined;
  const resultId = typeof params.result === "string" ? params.result : undefined;
  const playId = typeof params.play === "string" ? params.play : undefined;
  const initialQuiz = resultId ? { id: resultId, mode: "result" as const }
    : reviewId ? { id: reviewId, mode: "review" as const } : playId ? { id: playId, mode: "play" as const } : undefined;
  const create = params.new === "1" && !initialQuiz && !practice;
  return <QuizWorkspace key={initialQuiz && `${initialQuiz.mode}:${initialQuiz.id}`}
    initialQuiz={initialQuiz} initialCreate={create} practice={practice} documentId={documentId} courseId={courseId} />;
}
