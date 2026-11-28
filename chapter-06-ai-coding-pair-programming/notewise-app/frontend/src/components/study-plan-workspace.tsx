"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { inputClass, linkClass, practiceHref, readSource, studyRequest, type Course, type CourseList, type StudyPlan, type StudyTopic } from "@/lib/study";

function topicKey(topic: StudyTopic) {
  return `${topic.document_id}:${topic.page_number ?? ""}:${topic.chunk_index ?? ""}`;
}

function displayDate(isoDay: string) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", weekday: "short", timeZone: "UTC" })
    .format(new Date(isoDay + "T00:00:00Z"));
}

export function StudyPlanWorkspace({ initialCourseId }: { initialCourseId: string }) {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [selected, setSelected] = useState(initialCourseId);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [error, setError] = useState("");
  const course = courses?.find((item) => item.id === selected);

  useEffect(() => {
    const controller = new AbortController();
    studyRequest<CourseList>("/", undefined, controller.signal).then((payload) => {
      setCourses(payload.courses);
      setSelected(payload.courses.some(({ id }) => id === initialCourseId) ? initialCourseId : payload.courses[0]?.id ?? "");
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not load courses.");
    });
    return () => controller.abort();
  }, [initialCourseId]);

  useEffect(() => {
    if (!course) return;
    const controller = new AbortController();
    const offset = -new Date().getTimezoneOffset();
    studyRequest<StudyPlan>(`/${course.id}/plan?utc_offset_minutes=${offset}`, undefined, controller.signal)
      .then((value) => { if (!controller.signal.aborted) setPlan(value); })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not load your plan.");
      });
    return () => controller.abort();
  }, [course]);

  return (
    <>
      <h1 className="text-3xl font-bold text-ink">Study Plan</h1>
      <p className="mt-2 text-slate-600">Your next review depends on your last attempt and the time available before the exam.</p>
      {error && <p role="alert" className="mt-4 text-rose-700">{error}</p>}
      {!courses && !error && <p role="status" className="mt-4">Loading courses…</p>}
      {courses?.length === 0 && (
        <p className="mt-6">Start by <Link href="/dashboard/courses" className={linkClass}>creating a course</Link> and assigning materials.</p>
      )}
      {course && (
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 font-medium">
            Course
            <select className={inputClass} value={selected} onChange={(event) => {
              setPlan(null);
              setError("");
              setSelected(event.target.value);
            }}>
              {courses?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <p className="text-sm text-slate-600">{course.daily_minutes} min/day{course.exam_date && ` · Exam ${displayDate(course.exam_date)}`}</p>
          <Link href={`/dashboard/courses?course=${encodeURIComponent(course.id)}`} className={linkClass}>Course settings</Link>
        </div>
      )}
      {course && !plan && !error && <p role="status" className="mt-4">Preparing your plan…</p>}
      {plan && course && (
        <>
          <section className="mt-7" aria-labelledby="today">
            <h2 id="today" className="text-xl font-semibold">Today</h2>
            {!plan.days.length && <p className="mt-3 text-slate-600">The exam date has passed. Update it to start a new plan.</p>}
            {plan.days.length > 0 && (
              plan.topics.length === 0 ? <p className="mt-3 text-slate-600">Assign a ready material to this course to start planning.</p> :
                plan.days[0].tasks.length ? <StudyTasks tasks={plan.days[0].tasks} courseId={course.id} /> :
                  <p className="mt-3 text-slate-600">No review is due today.</p>
            )}
          </section>
          {plan.days.slice(1).some((day) => day.tasks.length > 0) && (
            <section className="mt-7">
              <h2 className="text-xl font-semibold">Upcoming review</h2>
              {plan.days.slice(1).filter((day) => day.tasks.length).map((day) => (
                <div key={day.date} className="mt-4">
                  <h3 className="text-sm font-semibold text-slate-600">{displayDate(day.date)}</h3>
                  <StudyTasks tasks={day.tasks} courseId={course.id} />
                </div>
              ))}
            </section>
          )}
          {plan.topics.length > 0 && (
            <section className="mt-7">
              <h2 className="text-xl font-semibold">Progress by section</h2>
              <div className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                {plan.topics.map((topic) => (
                  <details className="px-4 py-3" key={topicKey(topic)}>
                    <summary className="cursor-pointer break-words font-medium">
                      {topic.document_title} · {topic.label} · {topic.history.length
                        ? `${topic.history[0].correct}/${topic.history[0].total} last attempt`
                        : "No practice yet"}
                    </summary>
                    {topic.history.length > 0 && (
                      <ol className="mt-2 space-y-1 pl-4 text-sm text-slate-600">
                        {topic.history.map((attempt, index) => (
                          <li key={`${attempt.completed_at}-${index}`}>
                            <time dateTime={attempt.completed_at}>{new Date(attempt.completed_at).toLocaleDateString()}</time>
                            {" "}{attempt.correct}/{attempt.total} correct
                          </li>
                        ))}
                      </ol>
                    )}
                  </details>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}

function StudyTasks({ tasks, courseId }: { tasks: StudyPlan["days"][number]["tasks"]; courseId: string }) {
  return (
    <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
      {tasks.map(({ topic, minutes, reason }) => {
        const href = practiceHref({ ...topic, course_id: courseId });
        return (
          <li key={topicKey(topic)} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="break-words font-semibold">{topic.document_title} · {topic.label}</p>
                <p className="mt-1 text-sm text-slate-600">{minutes} min · {reason}</p>
              </div>
              {href && <Link href={href} className={linkClass}>Practice this section</Link>}
            </div>
            <SourcePreview topic={topic} />
          </li>
        );
      })}
    </ul>
  );
}

function SourcePreview({ topic }: { topic: StudyTopic }) {
  const [excerpts, setExcerpts] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function toggleSource() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (excerpts) return;
    setLoading(true);
    setError("");
    try {
      setExcerpts(await readSource(topic));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not load source.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-2">
      <button type="button" className={linkClass} aria-expanded={open} disabled={loading}
        onClick={() => void toggleSource()}>{open ? "Hide source" : "Read source"}</button>
      {open && (
        <div className="mt-2 max-h-72 overflow-auto rounded-lg bg-slate-50 p-3 text-sm leading-6">
          {loading && <p role="status">Loading source…</p>}
          {error && <p role="alert">{error}</p>}
          {excerpts?.map((excerpt, index) => <p key={index} className="mb-2 whitespace-pre-wrap">{excerpt}</p>)}
        </div>
      )}
    </div>
  );
}
