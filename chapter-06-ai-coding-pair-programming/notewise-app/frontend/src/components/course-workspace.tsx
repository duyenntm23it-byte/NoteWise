"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { buttonClass, inputClass, linkClass, planHref, studyRequest, type Course, type CourseList } from "@/lib/study";

export function CourseWorkspace({ initialCourseId }: { initialCourseId: string }) {
  const [data, setData] = useState<CourseList | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = data?.courses.find(({ id }) => id === selectedId);
  const courseMaterials = data?.materials.filter(({ course_id }) => course_id === selectedId) ?? [];
  const otherMaterials = data?.materials.filter(({ course_id }) => course_id !== selectedId) ?? [];

  useEffect(() => {
    const controller = new AbortController();
    studyRequest<CourseList>("/", undefined, controller.signal).then((payload) => {
      setData(payload);
      setSelectedId(payload.courses.find(({ id }) => id === initialCourseId)?.id ?? payload.courses[0]?.id ?? "");
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not load courses.");
    });
    return () => controller.abort();
  }, [initialCourseId]);

  async function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    setNotice("");
    try {
      const course = await studyRequest<Course>(selected ? `/${selected.id}` : "/", {
        method: selected ? "PUT" : "POST",
        body: {
          name: String(form.get("name") ?? ""),
          exam_date: String(form.get("exam_date") ?? "") || null,
          daily_minutes: Number(form.get("daily_minutes")),
        },
      });
      setData((current) => current && {
        ...current,
        courses: [...current.courses.filter(({ id }) => id !== course.id), course]
          .sort((left, right) => left.name.localeCompare(right.name)),
      });
      setSelectedId(course.id);
      setNotice("Course saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save course.");
    } finally {
      setPending(false);
    }
  }

  async function assignMaterial(material: CourseList["materials"][number], destination: string) {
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
      setNotice("Material assignment updated.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not assign material.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold text-ink">Courses</h1>
      <p className="mt-2 text-slate-600">Group your materials and set a daily study budget for each course.</p>
      {error && <p role="alert" className="mt-4 text-rose-700">{error}</p>}
      {notice && <p role="status" className="mt-4 text-emerald-800">{notice}</p>}
      {!data && !error && <p role="status" className="mt-4">Loading courses…</p>}
      {data && (
        <>
          <div className="mt-6 grid gap-5 lg:grid-cols-[240px_1fr]">
            <nav aria-label="Your courses" className="flex flex-col items-start gap-2">
              <button type="button" disabled={pending} aria-pressed={!selected} onClick={() => setSelectedId("")}
                className={linkClass}>+ New course</button>
              {data.courses.map((course) => (
                <button key={course.id} type="button" disabled={pending} aria-pressed={course.id === selectedId}
                  onClick={() => setSelectedId(course.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left ${course.id === selectedId ? "bg-indigo-100 font-semibold text-indigo-900" : "hover:bg-slate-100"}`}>
                  {course.name}
                </button>
              ))}
            </nav>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
              <h2 className="text-xl font-semibold">{selected ? "Course settings" : "New course"}</h2>
              <form key={selectedId} onSubmit={saveCourse} className="mt-4">
                <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-medium sm:col-span-2">
                    Course name
                    <input name="name" required maxLength={100} defaultValue={selected?.name} className={inputClass} />
                  </label>
                  <label className="grid gap-1 text-sm font-medium">
                    Exam date
                    <input name="exam_date" type="date" defaultValue={selected?.exam_date ?? ""} className={inputClass} />
                  </label>
                  <label className="grid gap-1 text-sm font-medium">
                    Minutes per day
                    <input name="daily_minutes" type="number" min={5} max={240} required defaultValue={selected?.daily_minutes ?? 30} className={inputClass} />
                  </label>
                  <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                    <button type="submit" className={buttonClass}>{selected ? "Save changes" : "Create course"}</button>
                  </div>
                </fieldset>
              </form>
            </section>
          </div>
          {selected && (
            <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">{selected.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">Course materials · {courseMaterials.length}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <Link href={`/dashboard/materials?course=${encodeURIComponent(selected.id)}`} className={buttonClass}>
                    Upload to this course
                  </Link>
                  <Link href={planHref(selected.id)} className={linkClass}>Open study plan</Link>
                </div>
              </div>
              {courseMaterials.length === 0 ? (
                <p className="mt-5 text-slate-600">
                  Add a PDF or TXT file to ask questions, generate quizzes and build your study plan.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-200">
                  {courseMaterials.map((material) => {
                    const query = new URLSearchParams({ document: material.id, course: selected.id });
                    return (
                      <li key={material.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="break-all font-medium">{material.title}</p>
                          <p className="text-sm capitalize text-slate-500">{material.status}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm">
                          {material.status === "ready" && (
                            <>
                              <Link href={`/dashboard/chat?${query}`} className={linkClass}>Ask about this file</Link>
                              <Link href={`/dashboard/quiz?${query}`} className={linkClass}>Create quiz</Link>
                            </>
                          )}
                          <button type="button" disabled={pending} onClick={() => void assignMaterial(material, "")}
                            className="font-medium text-slate-600 hover:underline" aria-label={`Remove ${material.title} from course`}>
                            Remove from course
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {otherMaterials.length > 0 && (
                <form key={selected.id} className="mt-5 flex flex-wrap items-end gap-3" onSubmit={(event) => {
                  event.preventDefault();
                  const id = new FormData(event.currentTarget).get("material");
                  const material = otherMaterials.find((item) => item.id === id);
                  if (material) void assignMaterial(material, selected.id);
                }}>
                  <label className="grid gap-1 text-sm font-medium">
                    Add an existing file
                    <select name="material" required defaultValue="" disabled={pending} className={inputClass}>
                      <option value="" disabled>Choose a material</option>
                      {otherMaterials.map((item) => {
                        const owner = data.courses.find((course) => course.id === item.course_id);
                        return <option key={item.id} value={item.id}>{item.title}{owner && ` (from ${owner.name})`}</option>;
                      })}
                    </select>
                  </label>
                  <button type="submit" disabled={pending} className={buttonClass}>Add to this course</button>
                </form>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
