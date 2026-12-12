"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { clearGuest, getGuestToken, getStoredAccessToken } from "@/components/auth-provider";
import { buttonClass, courseHref, inputClass, panelClass, studyRequest, type Course, type CourseList } from "@/lib/study";

export default function SaveGuestPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [courseId, setCourseId] = useState("");
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    studyRequest<CourseList>("/", undefined, controller.signal).then((value) => setCourses(value.courses))
      .catch(() => { if (!controller.signal.aborted) setError("Không thể tải danh sách môn."); });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    const guestToken = getGuestToken();
    if (!guestToken) {
      setError("Phiên khách đã hết hạn.");
      return;
    }
    setError("");
    setPending(true);
    try {
      let destination = courseId;
      if (!destination) {
        const course = await studyRequest<Course>("/", { method: "POST", body: { name: name.trim() } });
        destination = course.id;
        setCourses((current) => [...(current ?? []), course]);
        setCourseId(course.id);
      }
      const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
      const response = await fetch(`${base}/api/v1/auth/guest/save`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getStoredAccessToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ guest_token: guestToken, course_id: destination }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? "Phiên khách đã hết hạn." : "Không thể lưu dữ liệu. Hãy thử lại.");
      clearGuest();
      router.replace(courseHref(destination, "progress"));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể lưu dữ liệu.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AppShell>
      <section className={`max-w-xl p-6 ${panelClass}`}>
        <h1 className="text-2xl font-bold">Lưu vào môn</h1>
        <p className="mt-2 text-sm text-slate-600">Lưu tài liệu, bộ đề và kết quả vừa làm trong phiên khách.</p>
        {error && <p className="mt-3 text-rose-700" role="alert">{error}</p>}
        <form className="mt-5 space-y-4" onSubmit={save}>
          <label className="grid gap-2 text-sm font-semibold">Môn học
            <select className={inputClass} disabled={pending || !courses} value={courseId} onChange={(event) => setCourseId(event.target.value)}>
              <option value="">Tạo môn</option>
              {courses?.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
            </select>
          </label>
          {!courseId && <label className="grid gap-2 text-sm font-semibold">Tên môn mới
            <input className={inputClass} required maxLength={100} value={name} disabled={pending} onChange={(event) => setName(event.target.value)} />
          </label>}
          <div className="flex items-center gap-4">
            <button type="submit" className={buttonClass} disabled={pending || !courses || (!courseId && !name.trim())}>Lưu dữ liệu</button>
            <button type="button" disabled={pending} className="font-semibold text-brand" onClick={() => { clearGuest(); router.replace("/"); }}>Bỏ qua</button>
          </div>
        </form>
      </section>
    </AppShell>
  );
}
