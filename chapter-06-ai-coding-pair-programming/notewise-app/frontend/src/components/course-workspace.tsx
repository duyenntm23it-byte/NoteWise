"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { CourseDeckProgress } from "@/components/course-deck-progress";
import { CoursePlan } from "@/components/study-plan-workspace";
import { quizLibraryHref } from "@/lib/quiz-library";
import { buttonClass, courseHref, displayDay, examCountdown, inputClass, linkClass, localDay, materialStatuses, panelClass, secondaryButton, studyRequest, titleClass, type Course, type CourseList, type CourseTab } from "@/lib/study";

const coursesHref = "/dashboard/courses";
const tabs: { id: CourseTab | "quizzes"; label: string }[] = [
  { id: "materials", label: "Tài liệu" },
  { id: "quizzes", label: "Bộ đề" },
  { id: "progress", label: "Tiến độ" },
];

type Material = CourseList["materials"][number];

export function CourseWorkspace({ courseId, tab, focus, create, returnToGuestSave }: {
  courseId: string; tab: CourseTab; focus?: string; create: boolean; returnToGuestSave: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<CourseList | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [today, setToday] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = data?.courses.find(({ id }) => id === courseId);

  useEffect(() => {
    const controller = new AbortController();
    setToday(localDay());
    studyRequest<CourseList>("/", undefined, controller.signal).then((value) => {
      if (!controller.signal.aborted) setData(value);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Không thể tải danh sách môn học.");
    });
    return () => controller.abort();
  }, [refresh]);

  async function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const dateText = String(form.get("exam_date") ?? "").trim();
    const examDate = parseExamDate(dateText);
    setNotice("");
    if (dateText && !examDate) {
      setError("Nhập ngày thi hợp lệ theo định dạng ngày/tháng/năm, ví dụ 14/12/2026.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const course = await studyRequest<Course>(selected ? `/${selected.id}` : "/", {
        method: selected ? "PUT" : "POST",
        body: {
          name: String(form.get("name") ?? ""),
          exam_date: examDate,
          daily_minutes: selected?.daily_minutes ?? 30,
        },
      });
      setData((current) => current && {
        ...current,
        courses: [...current.courses.filter(({ id }) => id !== course.id), course]
          .sort((left, right) => left.name.localeCompare(right.name, "vi")),
      });
      if (selected) {
        setNotice("Đã lưu cài đặt môn.");
        setRefresh((value) => value + 1);
      } else {
        router.push(returnToGuestSave ? "/dashboard/save" : courseHref(course.id));
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể lưu môn học.");
    } finally {
      setPending(false);
    }
  }

  async function removeCourse(course: Course) {
    if (pending || !window.confirm(
      `Xóa môn “${course.name}”? Tài liệu, bộ đề và điểm đã lưu sẽ được giữ trong kho chung.`,
    )) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      await studyRequest(`/${course.id}`, { method: "DELETE" });
      setData((current) => current && {
        courses: current.courses.filter(({ id }) => id !== course.id),
        materials: current.materials.map((item) => item.course_id === course.id
          ? { ...item, course_id: null } : item),
      });
      setNotice(`Đã xóa môn “${course.name}”.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể xóa môn học.");
    } finally {
      setPending(false);
    }
  }

  async function assignMaterial(material: Material, destination: string) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      if (destination) {
        await studyRequest(`/${destination}/materials/${material.id}`, { method: "PUT" });
      } else {
        await studyRequest(`/${material.course_id}/materials/${material.id}`, { method: "DELETE" });
      }
      setData((current) => current && {
        ...current,
        materials: current.materials.map((item) => item.id === material.id
          ? { ...item, course_id: destination || null }
          : item),
      });
      setNotice(destination ? "Đã thêm tài liệu vào môn." : "Đã gỡ tài liệu khỏi môn.");
    } catch {
      setError("Không thể cập nhật tài liệu của môn. Hãy thử lại.");
    } finally {
      setPending(false);
    }
  }

  if (!data) {
    return (
      <>
        <h1 className={titleClass}>Môn học</h1>
        {error ? <div className="mt-5" role="alert"><p>{error}</p><button className={`mt-3 ${secondaryButton}`} onClick={() => {
          setError("");
          setRefresh((value) => value + 1);
        }}>Thử lại</button></div> : <p className="mt-5" role="status">Đang tải môn học…</p>}
      </>
    );
  }

  if (courseId && !selected) {
    return <section className={`${panelClass} p-6`}><h1 className={titleClass}>Không tìm thấy môn học</h1><Link href={coursesHref} className={`mt-4 ${secondaryButton}`}>Về danh sách môn</Link></section>;
  }

  const feedback = (
    <>
      {error && <p role="alert" className="my-4 rounded-md bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="my-4 rounded-md bg-teal-50 p-3 text-sm text-teal-800">{notice}</p>}
    </>
  );

  if (!selected) {
    return create ? (
      <>
        <Link href={coursesHref} className={`text-sm ${linkClass}`}>← Môn học</Link>
        <section className={`mt-4 max-w-2xl p-5 sm:p-7 ${panelClass}`}>
          <h1 className={titleClass}>Tạo môn học</h1>
          <p className="mt-2 text-sm text-slate-600">Bạn có thể bổ sung ngày thi sau.</p>
          {feedback}
          <CourseForm pending={pending} onSubmit={saveCourse} />
        </section>
      </>
    ) : <>{feedback}<CourseListView data={data} today={today} pending={pending} onRemove={removeCourse} /></>;
  }

  const assigned = data.materials.filter(({ course_id }) => course_id === selected.id);
  const available = data.materials.filter(({ course_id }) => course_id !== selected.id);
  const uploadHref = `/dashboard/materials?course=${encodeURIComponent(selected.id)}`;

  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Link href={coursesHref} className={linkClass}>Môn học</Link>
        <span aria-hidden> / </span><span className="min-w-0 break-words">{selected.name}</span>
      </nav>
      <header className={`p-5 sm:p-7 ${panelClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0">
            <p className="mb-2 flex flex-wrap gap-2 font-label text-xs font-semibold text-brand">
              <span className="rounded bg-indigo-50 px-2 py-1">{examCountdown(selected.exam_date, today)}{selected.exam_date && ` · ${displayDay(selected.exam_date)}`}</span>
            </p>
            <h1 className={`break-words ${titleClass}`}>{selected.name}</h1>
          </div>
          {tab === "materials" && <Link href={uploadHref} className={buttonClass}>Tải tài liệu lên <span aria-hidden>↑</span></Link>}
        </div>
        <nav aria-label="Chi tiết môn học" className="mt-6 grid grid-cols-3 gap-1 border-t border-line pt-4 sm:flex sm:gap-2">
          {tabs.map(({ id, label }) => (
            <Link key={id} href={id === "quizzes" ? quizLibraryHref(selected.id) : courseHref(selected.id, id)}
              aria-current={id === tab ? "page" : undefined}
              className={`flex min-h-10 items-center justify-center rounded-md px-2 py-2 text-center text-xs font-semibold sm:px-4 sm:text-sm ${id === tab ? "bg-brand text-white" : "text-slate-600 hover:bg-indigo-50 hover:text-brand"}`}>
              {label}{id === "materials" && <span className="ml-1.5 text-[11px] opacity-80">{assigned.length}</span>}
            </Link>
          ))}
        </nav>
      </header>

      {feedback}
      {tab === "progress" ? <CourseDeckProgress key={selected.id} courseId={selected.id} /> : tab === "plan" ? <CoursePlan key={`${selected.id}:${refresh}`} course={selected} view={tab} focus={focus} /> : (
        <section className="mt-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Tài liệu đã số hóa</h2>
              <p className="mt-1 text-sm text-slate-600">Tài liệu sẵn sàng có thể dùng để hỏi đáp hoặc tạo quiz.</p>
            </div>
            {assigned.some((item) => item.status === "pending" || item.status === "processing") && (
              <button type="button" className={secondaryButton} onClick={() => setRefresh((value) => value + 1)}>Cập nhật trạng thái</button>
            )}
          </div>
          {assigned.length === 0 ? (
            <div className="rounded-lg border border-dashed border-indigo-200 bg-white p-7 text-center">
              <p className="font-bold">Môn này chưa có tài liệu</p>
              <p className="mt-2 text-sm text-slate-600">Tải lên PDF, DOCX hoặc TXT tối đa 20 MB, hoặc thêm tệp đã có.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {assigned.map((material) => {
                const query = new URLSearchParams({ document: material.id, course: selected.id });
                const status = materialStatuses[material.status];
                return (
                  <li key={material.id} className={`flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 ${panelClass}`}>
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-indigo-50 text-xs font-bold text-accent">{material.title.toLowerCase().endsWith(".pdf") ? "PDF" : "TỆP"}</span>
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{material.title}</p>
                        <span className={`mt-1 inline-block rounded px-2 py-0.5 font-label text-xs font-semibold ${status?.color ?? "bg-slate-100 text-slate-700"}`}>{status?.label ?? "Chưa rõ trạng thái"}</span>
                        {material.status === "failed" && <p className="mt-1 text-xs text-rose-700">Kiểm tra định dạng tệp rồi thử tải lại.</p>}
                      </div>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-3 text-sm lg:w-auto">
                      {material.status === "ready" && (
                        <>
                          <Link href={`/dashboard/chat?${query}`} className={secondaryButton}>Hỏi đáp AI</Link>
                          <Link href={`/dashboard/quiz?${query}`} className={secondaryButton}>Tạo quiz</Link>
                        </>
                      )}
                      {material.status === "failed" && <Link href={uploadHref} className={secondaryButton}>Thử tải lại</Link>}
                      <button type="button" disabled={pending} onClick={() => void assignMaterial(material, "")}
                        className="min-h-10 px-1 text-slate-600 hover:underline" aria-label={`Gỡ ${material.title} khỏi môn`}>Gỡ khỏi môn</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {available.length > 0 && (
            <details className={`mt-5 p-4 ${panelClass}`}>
              <summary className="cursor-pointer font-semibold text-brand">Thêm tệp có sẵn</summary>
              <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(event) => {
                event.preventDefault();
                const id = new FormData(event.currentTarget).get("material");
                const material = available.find((item) => item.id === id);
                if (material) void assignMaterial(material, selected.id);
              }}>
                <label className="grid w-full min-w-0 gap-1 text-sm font-medium sm:max-w-md">
                  Tài liệu
                  <select name="material" required defaultValue="" disabled={pending} className={inputClass}>
                    <option value="" disabled>Chọn tệp để thêm</option>
                    {available.map((item) => {
                      const owner = data.courses.find((course) => course.id === item.course_id);
                      return <option key={item.id} value={item.id}>{item.title}{owner && ` (chuyển từ ${owner.name})`}</option>;
                    })}
                  </select>
                </label>
                <button type="submit" disabled={pending} className={secondaryButton}>Thêm vào môn</button>
              </form>
            </details>
          )}
        </section>
      )}
      <details className={`mt-6 p-4 ${panelClass}`}>
        <summary className="cursor-pointer font-semibold text-brand">Cài đặt môn học</summary>
        <CourseForm key={selected.id} course={selected} pending={pending} onSubmit={saveCourse} />
      </details>
    </>
  );
}

function formatExamDate(iso: string) {
  return iso.split("-").reverse().join("/");
}

function parseExamDate(value: string) {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!parts || parts[3] === "0000") return null;
  const iso = `${parts[3]}-${parts[2]}-${parts[1]}`;
  const date = new Date(iso);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}

function CourseForm({ course, pending, onSubmit }: { course?: Course; pending: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const [dateText, setDateText] = useState(() => formatExamDate(course?.exam_date ?? ""));
  return (
    <form onSubmit={onSubmit} className="mt-5">
      <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
          Tên môn học
          <input name="name" required maxLength={100} defaultValue={course?.name} className={inputClass} />
        </label>
        <div className="grid gap-1.5 text-sm font-medium">
          <label htmlFor="course-exam-date">Ngày thi</label>
          <div className="relative rounded-md focus-within:ring-2 focus-within:ring-brand">
            <input id="course-exam-date" name="exam_date" type="text" placeholder="dd/mm/yyyy"
              value={dateText} maxLength={10} onChange={(event) => setDateText(event.target.value)}
              className={`w-full pr-11 ${inputClass}`} />
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
              className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-brand">
              <rect x="4" y="6" width="16" height="15" rx="2" />
              <path d="M4 11h16M8 3v5m8-5v5" />
            </svg>
            <input type="date" aria-label="Chọn ngày thi từ lịch"
              value={parseExamDate(dateText) ?? ""}
              onChange={(event) => setDateText(formatExamDate(event.target.value))}
              className="absolute inset-y-0 right-0 w-11 cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full" />
          </div>
        </div>
        <button type="submit" className={`mt-2 ${buttonClass}`}>{pending ? "Đang lưu…" : course ? "Lưu thay đổi" : "Tạo môn học"}</button>
      </fieldset>
    </form>
  );
}

function normalizeCourseName(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

function CourseListView({ data, today, pending, onRemove }: {
  data: CourseList; today: string; pending: boolean; onRemove: (course: Course) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const courseMaterials = new Map<string, Material[]>();
  for (const material of data.materials) {
    if (!material.course_id) continue;
    const group = courseMaterials.get(material.course_id) ?? [];
    group.push(material);
    courseMaterials.set(material.course_id, group);
  }
  const normalized = normalizeCourseName(query.trim());
  const courses = data.courses.filter((course) => {
    const past = !!course.exam_date && course.exam_date < today;
    return (filter === "all" || past === (filter === "past")) &&
      normalizeCourseName(course.name).includes(normalized);
  });

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={titleClass}>Môn học</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Quản lý tài liệu và lịch ôn thi theo từng môn.</p>
        </div>
        <Link href={`${coursesHref}?new=1`} className={buttonClass}><span aria-hidden>+</span> Tạo môn học</Link>
      </header>
      {data.courses.length === 0 ? (
        <p className={`mt-6 p-6 text-sm text-slate-600 ${panelClass}`}>Chưa có môn học. Tạo môn đầu tiên để thêm tài liệu và bắt đầu lập lịch ôn.</p>
      ) : (
        <>
          <div className={`mt-6 flex flex-wrap items-center justify-between gap-3 p-3 ${panelClass}`}>
            <div className="flex flex-wrap gap-1" aria-label="Lọc môn học" role="group">
              {[["all", "Tất cả"], ["active", "Đang ôn"], ["past", "Đã qua ngày thi"]].map(([value, label]) => (
                <button key={value} type="button" aria-pressed={value === filter} onClick={() => setFilter(value)}
                  className={`min-h-9 rounded-md px-3 py-1 text-xs font-semibold ${value === filter ? "bg-brand text-white" : "text-slate-600 hover:bg-indigo-50"}`}>{label}</button>
              ))}
            </div>
            <input className={`w-full sm:w-64 ${inputClass}`} aria-label="Tìm theo tên môn học" placeholder="Tìm theo tên môn học" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          {courses.length === 0 && <p className="mt-6 text-sm text-slate-600">Không tìm thấy môn học.</p>}
          <ul className="mt-4 space-y-4">
            {courses.map((course) => {
              const materials = courseMaterials.get(course.id) ?? [];
              return (
                <li key={course.id} className={`grid items-center gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6 ${panelClass}`}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap gap-x-3 gap-y-1 font-label text-xs font-medium text-slate-600">
                      <span className="rounded bg-indigo-50 px-2 py-1 text-brand">{examCountdown(course.exam_date, today)}</span>
                    </p>
                    <h2 className="mt-2 break-words text-xl font-bold">{course.name}</h2>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      {materials.length} tài liệu
                      {course.quiz_count !== undefined && <span>· {course.quiz_count} bộ đề</span>}
                      {materials.slice(0, 3).map(({ id, title }) => <span key={id} className="max-w-full break-words rounded bg-indigo-50 px-2 py-1 text-brand">{title}</span>)}
                      {materials.length > 3 && <span>+{materials.length - 3} tệp</span>}
                    </p>
                  </div>
                  <div className="grid gap-2">
                    <p className="text-xs text-slate-600">{materials.filter(({ status }) => status === "ready").length} tệp sẵn sàng</p>
                    <Link href={courseHref(course.id)} aria-label={`Vào học môn ${course.name}`} className={secondaryButton}>Vào học <span className="ml-2" aria-hidden>→</span></Link>
                    <Link href={courseHref(course.id, "progress")} className={`text-xs ${linkClass}`}>Xem tiến độ</Link>
                    <button type="button" className="min-h-9 text-left text-xs font-semibold text-rose-700 hover:underline disabled:opacity-50"
                      disabled={pending} onClick={() => void onRemove(course)}>Xóa môn</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <Link href="/dashboard/materials" className={`mt-6 inline-block text-sm ${linkClass}`}>Kho tài liệu</Link>
    </>
  );
}
