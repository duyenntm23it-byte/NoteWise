"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { getStoredAccessToken, useAuth } from "@/components/auth-provider";
import { hasCompletedReview, isFullDeck, loadQuizLibrary, missedQuestions, quizResultHref, type QuizSummary } from "@/lib/quiz-library";
import { courseHref, studyRequest, type Course, type CourseList } from "@/lib/study";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const SESSION_EXPIRED = "Phiên đã hết hạn. Hãy đăng nhập lại.";

interface DocumentAnalytics {
  document_id: string;
  document_title: string;
  quiz_count: number;
  attempt_count: number;
  average_score_percent: number | null;
  accuracy_percent: number | null;
}

interface AnalyticsSummary {
  total_documents: number;
  ready_documents: number;
  total_quizzes: number;
  total_attempts: number;
  average_score_percent: number | null;
  overall_accuracy_percent: number | null;
  courses?: { course_id: string; attempt_count: number; accuracy_percent: number | null }[];
  documents: DocumentAnalytics[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isPercent(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function isDocumentAnalytics(value: unknown): value is DocumentAnalytics {
  return (
    isRecord(value) &&
    typeof value.document_id === "string" &&
    typeof value.document_title === "string" &&
    isCount(value.quiz_count) &&
    isCount(value.attempt_count) &&
    isPercent(value.average_score_percent) &&
    isPercent(value.accuracy_percent)
  );
}

function isAnalyticsSummary(value: unknown): value is AnalyticsSummary {
  return (
    isRecord(value) &&
    isCount(value.total_documents) &&
    isCount(value.ready_documents) &&
    isCount(value.total_quizzes) &&
    isCount(value.total_attempts) &&
    isPercent(value.average_score_percent) &&
    isPercent(value.overall_accuracy_percent) &&
    Array.isArray(value.documents) &&
    value.documents.every(isDocumentAnalytics)
  );
}

async function readPayload(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getApiError(value: unknown, statusCode: number): string {
  if (statusCode === 401) {
    return SESSION_EXPIRED;
  }
  if (isRecord(value) && typeof value.detail === "string") {
    return value.detail;
  }
  return "Không thể thực hiện yêu cầu. Hãy thử lại.";
}

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value)}%`;
}

export function AnalyticsWorkspace() {
  const router = useRouter();
  const { user, isLoading: isLoadingSession, sessionError } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseFilter, setCourseFilter] = useState("");
  const [documentCourses, setDocumentCourses] = useState<Record<string, string | null>>({});
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [deckResults, setDeckResults] = useState<QuizSummary[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoadingSession && !user && !sessionError) {
      router.replace("/login");
    }
  }, [isLoadingSession, router, sessionError, user]);

  const loadAnalytics = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setError(SESSION_EXPIRED);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [response, library] = await Promise.all([
        fetch(`${API_BASE_URL}/api/v1/analytics/summary`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        loadQuizLibrary().catch(() => null),
      ]);
      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(getApiError(payload, response.status));
      }
      if (!isAnalyticsSummary(payload)) {
        throw new Error("Phản hồi tiến độ không hợp lệ.");
      }
      setSummary(payload);
      setDeckResults(library?.filter((item) => item.latest_score !== null && isFullDeck(item)) ?? null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Không thể tải tiến độ học tập.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadAnalytics();
    }
  }, [loadAnalytics, user]);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    studyRequest<CourseList>("/", undefined, controller.signal).then((data) => {
      if (!controller.signal.aborted) {
        setCourses(data.courses);
        setDocumentCourses(Object.fromEntries(data.materials.map((material) => [material.id, material.course_id])));
      }
    }).catch(() => {
      // The overview can still be shown when the course list is unavailable.
    });
    return () => controller.abort();
  }, [user]);

  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
        <p className="text-sm font-medium text-slate-500" role={sessionError ? "alert" : "status"}>
          {sessionError ?? "Đang mở khu vực học tập…"}
        </p>
      </main>
    );
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="rounded-lg border border-line bg-white p-8 text-sm text-slate-500" role="status">
          Đang tải tiến độ…
        </p>
      </AppShell>
    );
  }

  if (error || !summary) {
    return (
      <AppShell>
        <section
          className="rounded-lg border border-rose-200 bg-white p-6 shadow-sm"
          role="alert"
        >
          <h1 className="text-lg font-semibold text-ink">Không thể tải tiến độ</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {error ?? "Chưa có dữ liệu tổng hợp."}
          </p>
          <button
            type="button"
            onClick={() => void loadAnalytics()}
            className="mt-5 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100"
          >
            Thử lại
          </button>
        </section>
      </AppShell>
    );
  }

  const needsReview = (deckResults ?? []).filter((deck) => !hasCompletedReview(deck.latest_attempt_id));
  const metrics = [
    { label: "Tỉ lệ đúng", value: formatPercent(summary.overall_accuracy_percent) },
    { label: "Lượt đã nộp", value: summary.total_attempts },
    { label: "Câu cần ôn", value: deckResults === null ? "—" : needsReview.reduce((sum, deck) => sum + missedQuestions(deck), 0) },
  ];
  const visibleDocuments = summary.documents.filter((document) =>
    !courseFilter || documentCourses[document.document_id] === courseFilter);

  return (
    <AppShell>
      <section>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Tiến độ</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          Xem kết quả các lượt làm quiz và phần cần ôn lại.
        </p>
      </section>

      <section aria-label="Tóm tắt" className="mt-6 grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-white">
        {metrics.map(({ label, value }) => (
          <div key={label} className="p-3 sm:p-5">
            <p className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{value}</p>
            <p className="mt-1 text-sm text-slate-600">{label}</p>
          </div>
        ))}
      </section>

      {courses.length > 0 && (
        <section className="mt-6 rounded-lg border border-line bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold">Tiến độ theo môn</h2>
          <ul className="mt-3 divide-y divide-line">
            {courses.map((course) => {
              const stats = summary.courses?.find((item) => item.course_id === course.id);
              const percent = stats?.accuracy_percent ?? null;
              const missed = needsReview.filter((deck) => deck.course_id === course.id)
                .reduce((sum, deck) => sum + missedQuestions(deck), 0);
              return (
                <li key={course.id} className="grid items-center gap-3 py-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_auto]">
                  <div>
                    <p className="break-words font-semibold">{course.name}</p>
                    <p className="text-sm text-slate-600">{stats ? `${stats.attempt_count} lượt đã nộp` : "Chưa luyện tập"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {percent !== null && <progress aria-label={`Tỉ lệ đúng của ${course.name}`} max={100} value={percent} className="h-2 w-full accent-brand" />}
                    <span className="text-sm font-semibold">{formatPercent(percent)}</span>
                  </div>
                  <span className="text-sm text-slate-600">{deckResults === null ? "—" : `${missed} câu cần ôn`}</span>
                  <Link href={courseHref(course.id, "progress")} className="text-sm font-semibold text-brand hover:underline">Xem chi tiết</Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {summary.total_documents === 0 && summary.total_quizzes === 0 && (
        <section className="mt-6 rounded-lg border border-indigo-100 bg-indigo-50/70 p-6">
          <h2 className="font-semibold text-indigo-950">Chưa có tiến độ ôn tập</h2>
          <p className="mt-2 text-sm leading-6 text-indigo-800/80">
            Tạo môn, thêm tài liệu và làm quiz để xem kết quả ôn tập.
          </p>
          <Link
            href="/dashboard/courses"
            className="mt-4 inline-flex rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand transition hover:bg-indigo-50 focus:outline-none focus:ring-4 focus:ring-indigo-100"
          >
            Mở môn học
          </Link>
        </section>
      )}

      <section className="mt-8 rounded-lg border border-line bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Kết quả theo tài liệu</h2>
            <p className="mt-1 text-sm text-slate-500">Kết quả từ các lượt làm quiz đã nộp.</p>
          </div>
          <select aria-label="Lọc kết quả theo môn" value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} className="rounded-md border border-line bg-white px-3 py-2 text-sm">
            <option value="">Tất cả môn</option>
            {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
          </select>
        </div>

        {visibleDocuments.length === 0 ? (
          <p className="mt-6 rounded-md bg-slate-50 p-4 text-sm text-slate-500">
            Kết quả theo tài liệu sẽ xuất hiện khi có lượt làm quiz.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-line">
            {visibleDocuments.map((document) => {
              const accuracy = document.accuracy_percent;
              return (
                <article key={document.document_id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-semibold text-ink">
                        {document.document_title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {document.quiz_count} quiz · {document.attempt_count} lượt làm
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-slate-700">
                      {formatPercent(accuracy)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-8">
        <div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-ink">Kết quả theo bộ đề</h2>
          <p className="mt-1 text-sm text-slate-500">
            Điểm và lời giải của lượt làm đầy đủ gần nhất.
          </p>
        </div>

        {deckResults === null ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-5 text-sm" role="alert">
            <p>Không thể tải kết quả theo bộ đề.</p>
            <button type="button" className="font-semibold underline" onClick={() => void loadAnalytics()}>Thử lại</button>
          </div>
        ) : deckResults.length === 0 ? (
          <p className="mt-4 rounded-lg border border-line bg-white p-5 text-sm text-slate-600">Chưa có lượt làm bộ đề nào.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-white">
            {deckResults.map((deck) => (
              <li key={deck.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 sm:px-5">
                <div className="min-w-0">
                  <h3 className="break-words font-semibold text-ink">{deck.title}</h3>
                  <p className="mt-1 break-words text-sm text-slate-600">{deck.course_name ?? "Chưa gắn môn"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <p className="font-semibold text-ink">{deck.latest_score}/{deck.total_questions} đúng</p>
                  <p className="text-slate-600">{missedQuestions(deck)} câu chưa đúng</p>
                  <Link href={quizResultHref(deck)} aria-label={`Xem kết quả · ${deck.title}`}
                    className="font-semibold text-brand hover:underline">Xem kết quả</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Link href="/dashboard/quiz" className="mt-6 inline-block text-sm font-semibold text-brand hover:underline">Mở danh sách quiz</Link>
    </AppShell>
  );
}
