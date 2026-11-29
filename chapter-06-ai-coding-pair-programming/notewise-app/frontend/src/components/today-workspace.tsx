"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { isFullDeck, loadQuizLibrary, missedQuestions, quizLibraryHref, quizReviewHref, type QuizSummary } from "@/lib/quiz-library";
import { buttonClass, examCountdown, localDay, panelClass, studyRequest, titleClass, type Course, type CourseList } from "@/lib/study";

export function TodayWorkspace() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [today, setToday] = useState("");
  const [loading, setLoading] = useState(true);
  const [failures, setFailures] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setFailures(false);
      const date = localDay();
      setToday(date);
      try {
        const [data, library] = await Promise.all([
          studyRequest<CourseList>("/", undefined, controller.signal),
          loadQuizLibrary(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setCourses(data.courses);
        setQuizzes(library);
      } catch {
        if (!controller.signal.aborted) {
          setCourses(null);
          setQuizzes([]);
          setFailures(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [refresh]);

  const courseById = new Map(courses?.map((course) => [course.id, course]));
  const reviewDecks = quizzes
    .map((quiz) => ({ quiz, missed: missedQuestions(quiz), course: courseById.get(quiz.course_id ?? "") }))
    .filter(({ quiz, missed, course }) => isFullDeck(quiz) && missed > 0 &&
      (!course?.exam_date || course.exam_date >= today))
    .sort((left, right) => (left.course?.exam_date ?? "9999").localeCompare(right.course?.exam_date ?? "9999") ||
      right.missed - left.missed);
  const [first, ...remaining] = reviewDecks.slice(0, 4);

  return (
    <>
      <header className="mb-7">
        <p className="mb-2 font-label text-sm text-slate-600">{today && new Intl.DateTimeFormat("vi-VN", { dateStyle: "full", timeZone: "UTC" }).format(new Date(today + "T00:00:00Z"))}</p>
        <h1 className={titleClass}>Hôm nay</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Ôn lại các câu chưa đúng từ những bộ đề bạn đã làm.</p>
      </header>
      {loading && <p className={`${panelClass} p-6`} role="status">Đang tìm bộ đề cần ôn…</p>}
      {!loading && failures && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
          <span>Không thể tải bộ đề cần ôn.</span>
          <button className="font-bold underline" onClick={() => setRefresh((value) => value + 1)}>Thử lại</button>
        </div>
      )}
      {!loading && first && (
        <div className={`grid items-start gap-5 ${remaining.length ? "xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""}`}>
          <article className={`${panelClass} min-w-0 border-t-4 border-t-accent p-5 sm:p-7`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-label text-xs font-bold uppercase tracking-wider text-accent">Ưu tiên hàng đầu</p>
              <span className="max-w-full break-words rounded bg-indigo-50 px-2 py-1 font-label text-xs font-semibold text-brand">{first.course?.name ?? first.quiz.course_name ?? "Chưa gắn môn"}</span>
            </div>
            <h2 className="mt-4 break-words text-xl font-bold sm:text-2xl">{first.quiz.title}</h2>
            {first.course?.exam_date && <p className="mt-2 text-sm text-slate-600">{examCountdown(first.course.exam_date, today)}</p>}
            <div className="mt-5 rounded-md bg-indigo-50 p-4 text-sm text-brand">
              <p className="font-bold">{first.missed} câu cần ôn</p>
              <p className="mt-1 leading-6">Lượt làm đề gần nhất đúng {first.quiz.latest_score}/{first.quiz.total_questions} câu.</p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link href={quizReviewHref(first.quiz)} className={buttonClass}>Làm lại {first.missed} câu <span aria-hidden>→</span></Link>
              <Link href={quizLibraryHref()} className="text-sm font-semibold text-brand hover:underline">Mở kho đề</Link>
            </div>
          </article>
          {remaining.length > 0 && (
            <section className={`${panelClass} min-w-0 p-5`}>
              <h2 className="font-bold">Tiếp theo hôm nay</h2>
              <ul className="mt-2 divide-y divide-line">
                {remaining.map(({ quiz, missed, course }) => (
                  <li key={quiz.id} className="py-3 text-sm">
                    <Link className="break-words font-semibold text-brand hover:underline" href={quizReviewHref(quiz)}>{quiz.title}</Link>
                    <p className="mt-1 break-words text-slate-600">{course?.name ?? quiz.course_name ?? "Chưa gắn môn"} · {missed} câu cần ôn</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {!loading && !first && courses && (
        <section className={`${panelClass} border-t-4 border-t-accent p-6 sm:p-8`}>
          <h2 className="text-xl font-bold">{quizzes.length ? "Hôm nay chưa có bộ đề cần ôn" : "Bắt đầu với bộ đề đầu tiên"}</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{quizzes.length
            ? "Mở kho đề để chọn bộ đề muốn làm."
            : "Tải tài liệu vào môn học, rồi tạo hoặc nhập một bộ đề để luyện tập."}</p>
          <Link href={courses.length || quizzes.length ? quizLibraryHref() : "/dashboard/courses?new=1"} className={`mt-5 ${buttonClass}`}>{courses.length || quizzes.length ? "Mở kho đề" : "Tạo môn học"}</Link>
        </section>
      )}
    </>
  );
}
