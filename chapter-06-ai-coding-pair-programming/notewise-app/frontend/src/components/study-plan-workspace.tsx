"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonClass, courseHref, displayDay, linkClass, loadPlan, panelClass, practiceHref, readSource, secondaryButton, sourceLabel, studyReason, studyRequest, titleClass, topicKey, type Course, type CourseList, type PracticeTarget, type StudyPlan, type StudyTask, type StudyTopic } from "@/lib/study";

export function StudyPlanWorkspace() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    studyRequest<CourseList>("/", undefined, controller.signal)
      .then((data) => setCourses(data.courses))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, []);

  return (
    <>
      <h1 className={titleClass}>Kế hoạch ôn</h1>
      {error && <p className="mt-4 text-rose-800" role="alert">Không thể tải danh sách môn học.</p>}
      {!courses && !error && <p className="mt-4" role="status">Đang tải môn học…</p>}
      {courses?.length === 0 && <Link href="/dashboard/courses?new=1" className={`mt-4 ${buttonClass}`}>Tạo môn học</Link>}
      {!!courses?.length && (
        <ul className="mt-5 space-y-3">
          {courses.map((course) => <li key={course.id} className={`p-4 ${panelClass}`}><Link className={linkClass} href={courseHref(course.id, "plan")}>{course.name}</Link></li>)}
        </ul>
      )}
    </>
  );
}

export function CoursePlan({ course, view, focus }: { course: Course; view: "plan" | "progress"; focus?: string }) {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadPlan(course.id, controller.signal).then(setPlan).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [course.id, retry]);

  if (error) return (
    <div className={`mt-6 p-5 ${panelClass}`} role="alert">
      <p className="text-rose-800">Không thể tải {view === "plan" ? "kế hoạch ôn" : "tiến độ"} của môn.</p>
      <button type="button" className={`mt-3 ${secondaryButton}`} onClick={() => {
        setError(false);
        setRetry((value) => value + 1);
      }}>Thử lại</button>
    </div>
  );
  if (!plan) return <p className={`mt-6 p-5 ${panelClass}`} role="status">Đang tải {view === "plan" ? "kế hoạch ôn" : "tiến độ"}…</p>;
  if (view === "progress") return <CourseProgress courseId={course.id} topics={plan.topics} />;

  const focusedTopic = plan.topics.find((topic) => topicKey(topic) === focus);
  const focusedTask = focusedTopic && plan.days.flatMap(({ tasks }) => tasks).find(({ topic }) => topicKey(topic) === focus);

  return (
    <section className="mt-6" aria-label="Lịch ôn theo ngày">
      {focus && !focusedTopic && <p className="mb-4 rounded-md bg-amber-50 p-4 text-sm text-amber-900" role="status">Phần được chọn hiện không còn trong môn. Bạn có thể mở một phần khác bên dưới.</p>}
      {focusedTopic && <StudyTaskCard key={focus} courseId={course.id} topic={focusedTopic} task={focusedTask} highlighted />}
      {!plan.topics.length ? (
        <div className={`p-5 ${panelClass}`}>
          <h2 className="text-xl font-bold">Chưa có phần để ôn</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Thêm tài liệu PDF hoặc TXT và chờ xử lý xong để tạo lịch ôn.</p>
          <Link href={courseHref(course.id)} className={`mt-4 ${buttonClass}`}>Mở tài liệu</Link>
        </div>
      ) : !plan.days.length ? (
        <p className={`mt-4 p-5 text-sm ${panelClass}`}>Ngày thi đã qua. Cập nhật ngày thi trong cài đặt môn để lập lịch mới.</p>
      ) : (
        plan.days.map((day, index) => {
          const tasks = day.tasks.filter(({ topic }) => topicKey(topic) !== focus);
          if (index > 0 && !tasks.length) return null;
          if (!tasks.length && day.tasks.length) return null;
          return (
            <section className="mt-5 first:mt-0" key={day.date}>
              <h2 className="mb-3 text-lg font-bold">{index === 0 ? "Ôn hôm nay" : displayDay(day.date)}</h2>
              {tasks.length ? <div className="space-y-3">{tasks.map((task, taskIndex) => (
                <StudyTaskCard key={topicKey(task.topic)} courseId={course.id} topic={task.topic} task={task} highlighted={!focusedTopic && index === 0 && taskIndex === 0} />
              ))}</div> : <p className={`p-5 text-sm text-slate-600 ${panelClass}`}>Không có phần đến lịch ôn hôm nay.</p>}
            </section>
          );
        })
      )}
    </section>
  );
}

function StudyTaskCard({ courseId, topic, task, highlighted = false }: { courseId: string; topic: StudyTopic; task?: StudyTask; highlighted?: boolean }) {
  const href = practiceHref({ ...topic, course_id: courseId });
  return (
    <article aria-label={`${topic.document_title} · ${sourceLabel(topic)}`}
      className={`min-w-0 p-5 sm:p-6 ${panelClass} ${highlighted ? "border-t-4 border-t-accent" : ""}`}>
      <p className="inline-block max-w-full break-words rounded bg-indigo-50 px-2 py-1 font-label text-xs font-semibold text-brand">Nguồn · {topic.document_title} · {sourceLabel(topic)}</p>
      <h3 className="mt-3 break-words text-lg font-bold">Ôn {sourceLabel(topic).toLocaleLowerCase("vi")} · {topic.document_title}</h3>
      {task && <p className="mt-2 text-sm leading-6 text-slate-600">{task.minutes} phút · {studyReason(task)}</p>}
      <SourcePreview topic={topic} />
      {href && <Link href={href} className={`mt-4 ${highlighted ? buttonClass : secondaryButton}`}>Luyện phần này</Link>}
    </article>
  );
}

function CourseProgress({ courseId, topics }: { courseId: string; topics: StudyTopic[] }) {
  const attempts = topics.flatMap((topic) => topic.history.map((attempt) => ({ topic, ...attempt })))
    .sort((left, right) => right.completed_at.localeCompare(left.completed_at));

  return (
    <section className={`mt-6 p-5 sm:p-7 ${panelClass}`}>
      <h2 className="text-xl font-bold">Kết quả luyện tập gần đây</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">{attempts.length ? "Điểm theo trang hoặc đoạn nguồn, sắp xếp theo ngày làm." : "Chưa có kết quả cho môn này. Điểm theo phần sẽ xuất hiện sau khi bạn nộp quiz."}</p>
      {attempts.length === 0 ? <Link href={courseHref(courseId, "plan")} className={`mt-4 ${buttonClass}`}>Mở kế hoạch ôn</Link> : (
        <ol className="mt-5 space-y-3">
          {attempts.map(({ topic, completed_at, correct, total }, index) => (
            <li key={`${topicKey(topic)}:${completed_at}:${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-indigo-50 p-4">
              <div className="min-w-0">
                <p className="break-words font-semibold">{topic.document_title} · {sourceLabel(topic)}</p>
                <p className="mt-1 text-sm text-slate-700"><strong>{correct}/{total} câu đúng</strong> · <time dateTime={completed_at}>{new Date(completed_at).toLocaleDateString("vi-VN")}</time></p>
              </div>
              <Link href={courseHref(courseId, "plan", topic)} className={`text-sm ${linkClass}`}>Ôn lại phần này</Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function SourcePreview({ topic, label = "Đọc nguồn", title, selectExcerpts }: {
  topic: PracticeTarget;
  label?: string;
  title?: string;
  selectExcerpts?: (excerpts: string[]) => string[];
}) {
  const [excerpts, setExcerpts] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function toggleSource() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (excerpts) return;
    setLoading(true);
    setError(false);
    try {
      const source = await readSource(topic);
      setExcerpts(selectExcerpts ? selectExcerpts(source) : source);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-3">
      <button type="button" className={`min-h-9 text-sm ${linkClass}`} aria-expanded={open} disabled={loading}
        onClick={() => void toggleSource()}>{open ? "Ẩn nguồn" : label}</button>
      {open && (
        <div className="mt-1 max-h-72 overflow-auto rounded-md bg-indigo-50 p-4 text-sm leading-6">
          {title && <p className="mb-2 break-words font-semibold">{title}</p>}
          {loading && <p role="status">Đang tải nguồn…</p>}
          {error && <p role="alert" className="text-rose-800">Không thể tải nguồn. Hãy đóng và mở lại để thử lại.</p>}
          {excerpts?.length === 0 && <p>Không tìm thấy câu được dẫn trên nguồn đã lưu.</p>}
          {excerpts?.map((excerpt, index) => <p key={index} className="mb-2 whitespace-pre-wrap break-words last:mb-0">{excerpt}</p>)}
        </div>
      )}
    </div>
  );
}
