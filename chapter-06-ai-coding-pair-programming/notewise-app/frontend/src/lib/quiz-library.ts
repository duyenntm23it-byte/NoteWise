import { getStoredAccessToken } from "@/components/auth-provider";

export const quizApiUrl = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}/api/v1/quizzes`;

export interface QuizSummary {
  id: string;
  title: string;
  total_questions: number;
  created_at: string;
  latest_score: number | null;
  latest_attempt_id?: string | null;
  document_id?: string;
  document_title?: string;
  course_name?: string | null;
  course_id?: string | null;
  kind?: string;
}

function isQuizSummary(value: unknown): value is QuizSummary {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "string" &&
    "title" in value && typeof value.title === "string" &&
    "total_questions" in value && typeof value.total_questions === "number" &&
    "created_at" in value && typeof value.created_at === "string" &&
    "latest_score" in value && (typeof value.latest_score === "number" || value.latest_score === null);
}

export async function loadQuizLibrary(signal?: AbortSignal): Promise<QuizSummary[]> {
  const token = getStoredAccessToken();
  if (!token) throw new Error("Hãy đăng nhập để xem kho đề.");
  const response = await fetch(`${quizApiUrl}/`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!response.ok) throw new Error(response.status === 401
    ? "Phiên đã hết hạn. Hãy đăng nhập lại." : "Không thể tải kho đề.");
  const payload: unknown = await response.json();
  if (!Array.isArray(payload) || !payload.every(isQuizSummary)) {
    throw new Error("Phản hồi danh sách quiz không hợp lệ.");
  }
  return payload;
}

export function hasCompletedReview(attemptId?: string | null) {
  try {
    return Boolean(attemptId && localStorage.getItem("notewise.review." + attemptId));
  } catch {
    return false;
  }
}

export function completeReview(attemptId?: string | null) {
  try {
    if (attemptId) localStorage.setItem("notewise.review." + attemptId, "1");
  } catch {
    // The current result still works when browser storage is unavailable.
  }
}

export function missedQuestions(quiz: QuizSummary) {
  return quiz.latest_score === null ? 0 : Math.max(0, quiz.total_questions - quiz.latest_score);
}

export function isFullDeck(quiz: QuizSummary) {
  return quiz.kind !== "practice" && !(quiz.kind === "legacy" && quiz.total_questions === 3);
}

export function quizLibraryHref(courseId?: string) {
  return courseId ? `/dashboard/quiz?${new URLSearchParams({ course: courseId })}` : "/dashboard/quiz";
}

export function quizReviewHref(quiz: QuizSummary) {
  const params = new URLSearchParams({ review: quiz.id });
  if (quiz.course_id) params.set("course", quiz.course_id);
  return `/dashboard/quiz?${params}`;
}

export function quizResultHref(quiz: QuizSummary) {
  const params = new URLSearchParams({ result: quiz.id });
  if (quiz.course_id) params.set("course", quiz.course_id);
  return `/dashboard/quiz?${params}`;
}
