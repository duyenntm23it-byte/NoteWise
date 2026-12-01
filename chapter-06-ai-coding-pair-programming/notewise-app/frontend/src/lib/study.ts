import { getStoredAccessToken } from "@/components/auth-provider";

export interface Course {
  id: string;
  name: string;
  exam_date: string | null;
  daily_minutes: number;
  quiz_count?: number;
}

export interface CourseList {
  courses: Course[];
  materials: { id: string; title: string; status: string; course_id: string | null }[];
}

export interface PracticeSource {
  page_number?: number | null;
  chunk_index?: number | null;
}

export interface PracticeTarget extends PracticeSource {
  document_id: string;
  course_id?: string;
}

export interface StudyTopic extends PracticeTarget {
  document_title: string;
  label: string;
  history: { completed_at: string; correct: number; total: number }[];
}

export interface StudyTask {
  topic: StudyTopic;
  minutes: number;
  reason: string;
}

export interface StudyPlan {
  topics: StudyTopic[];
  days: { date: string; tasks: StudyTask[] }[];
}

export function practiceHref(target: PracticeTarget) {
  const params = new URLSearchParams({ document: target.document_id });
  if (typeof target.page_number === "number") {
    params.set("page", String(target.page_number));
  } else if (typeof target.chunk_index === "number") {
    params.set("passage", String(target.chunk_index));
  } else {
    return null;
  }
  if (target.course_id) params.set("course", target.course_id);
  return `/dashboard/quiz?${params}`;
}

export type CourseTab = "materials" | "plan" | "progress";

export function courseHref(courseId: string, tab: CourseTab = "materials", topic?: PracticeTarget) {
  const params = new URLSearchParams({ course: courseId });
  if (tab !== "materials") params.set("tab", tab);
  if (topic) params.set("focus", topicKey(topic));
  return `/dashboard/courses?${params}`;
}

export function topicKey(topic: PracticeTarget) {
  return `${topic.document_id}:${topic.page_number ?? ""}:${topic.chunk_index ?? ""}`;
}

export function sourceLabel(topic: PracticeSource) {
  if (topic.page_number != null) return `Trang ${topic.page_number}`;
  if (topic.chunk_index != null) return `Đoạn ${topic.chunk_index + 1}`;
  return "Nguồn tài liệu";
}

export function loadPlan(courseId: string, signal?: AbortSignal) {
  const offset = -new Date().getTimezoneOffset();
  return studyRequest<StudyPlan>(`/${encodeURIComponent(courseId)}/plan?utc_offset_minutes=${offset}`, undefined, signal);
}

export function localDay(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function displayDay(date: string) {
  return new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T00:00:00Z`));
}

export function examCountdown(date: string | null, today: string) {
  if (!date || !today) return "Chưa đặt ngày thi";
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  if (days < 0) return "Đã qua ngày thi";
  if (days === 0) return "Thi hôm nay";
  return `Còn ${days} ngày đến kỳ thi`;
}

export function studyReason(task: StudyTask) {
  const latest = task.topic.history[0];
  if (!latest) return "Bạn chưa luyện phần này.";
  if (latest.correct === latest.total) return `Đến lịch ôn lại sau lượt đạt ${latest.correct}/${latest.total} câu đúng.`;
  return `Lần gần nhất bạn trả lời đúng ${latest.correct}/${latest.total} câu ở phần này.`;
}

export const materialStatuses: Record<string, { label: string; color: string }> = {
  ready: { label: "Sẵn sàng", color: "bg-teal-50 text-teal-800" },
  processing: { label: "Đang xử lý", color: "bg-indigo-50 text-indigo-800" },
  failed: { label: "Thất bại", color: "bg-rose-50 text-rose-800" },
  pending: { label: "Chờ xử lý", color: "bg-amber-50 text-amber-800" },
};

export async function studyRequest<T>(
  path: string,
  options?: { method: "POST" | "PUT" | "DELETE"; body?: object },
  signal?: AbortSignal,
): Promise<T> {
  return request<T>(`/courses${path}`, options, signal);
}

export function readSource(topic: PracticeTarget) {
  const params = new URLSearchParams();
  if (topic.page_number != null) params.set("page_number", String(topic.page_number));
  else if (topic.chunk_index != null) params.set("chunk_index", String(topic.chunk_index));
  return request<string[]>(`/materials/${topic.document_id}/source?${params}`);
}

async function request<T>(
  path: string,
  options?: { method: "POST" | "PUT" | "DELETE"; body?: object },
  signal?: AbortSignal,
): Promise<T> {
  const token = getStoredAccessToken();
  if (!token) throw new Error("Hãy đăng nhập để mở khu vực học tập.");
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (options?.body) headers["Content-Type"] = "application/json";
  const response = await fetch(`${base}/api/v1${path}`, {
    method: options?.method,
    signal,
    headers,
    body: options?.body ? JSON.stringify(options.body) : undefined,
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const fallback = response.status === 401 ? "Phiên đã hết hạn. Hãy đăng nhập lại." : "Không thể thực hiện yêu cầu. Hãy thử lại.";
    throw new Error(typeof payload?.detail === "string" ? payload.detail : fallback);
  }
  return payload as T;
}

export const linkClass = "font-semibold text-brand hover:underline";
export const buttonClass = "inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent disabled:opacity-50";
export const inputClass = "min-h-10 min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export const secondaryButton = "inline-flex min-h-10 w-fit items-center justify-center rounded-md bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-brand hover:bg-indigo-100 disabled:opacity-50";
export const panelClass = "rounded-lg border border-line bg-white";
export const titleClass = "text-3xl font-bold tracking-tight text-ink sm:text-4xl";
