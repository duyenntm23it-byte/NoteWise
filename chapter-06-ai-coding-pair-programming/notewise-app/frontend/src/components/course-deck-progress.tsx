"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { readQuizDraft } from "@/lib/quiz-draft";
import { hasCompletedReview, isFullDeck, loadQuizLibrary, missedQuestions, quizLibraryHref, quizResultHref, quizReviewHref, type QuizSummary } from "@/lib/quiz-library";
import { buttonClass, linkClass, panelClass } from "@/lib/study";

export function CourseDeckProgress({ courseId }: { courseId: string }) {
  const { user } = useAuth();
  const [decks, setDecks] = useState<QuizSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadQuizLibrary(controller.signal).then((items) => {
      if (!controller.signal.aborted) setDecks(items.filter((item) => item.course_id === courseId && isFullDeck(item)));
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [courseId, request]);

  return (
    <section className={`mt-6 p-5 sm:p-7 ${panelClass}`}>
      <h2 className="text-xl font-bold">Kết quả làm đề</h2>
      {error ? (
        <div className="mt-3" role="alert">
          <p>Không thể tải kết quả làm đề.</p>
          <button type="button" className={linkClass} onClick={() => {
            setError(false);
            setRequest((value) => value + 1);
          }}>Thử lại</button>
        </div>
      ) : decks === null ? <p className="mt-3" role="status">Đang tải kết quả…</p>
        : decks.length === 0 ? (
          <>
            <p className="mt-3">Môn này chưa có bộ đề.</p>
            <Link className={`mt-4 ${buttonClass}`} href={quizLibraryHref(courseId)}>Mở bộ đề</Link>
          </>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {decks.map((deck) => {
              const resume = user && readQuizDraft(user.id, deck.id);
              const missed = hasCompletedReview(deck.latest_attempt_id) ? 0 : missedQuestions(deck);
              return (
                <li key={deck.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold">{deck.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {deck.latest_score === null ? "Chưa làm đề" : `${deck.latest_score}/${deck.total_questions} câu đúng`}
                    </p>
                  </div>
                  {resume || deck.latest_score === null ? (
                    <Link className={buttonClass} href={`/dashboard/quiz?${new URLSearchParams({ course: courseId, play: deck.id })}`}>{resume ? "Tiếp tục làm bài" : "Làm đề"}</Link>
                  ) : missed > 0 ? (
                    <Link className={buttonClass} href={quizReviewHref(deck)}>Ôn lại {missed} câu sai</Link>
                  ) : (
                    <Link className={linkClass} href={quizResultHref(deck)}>Xem kết quả</Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
