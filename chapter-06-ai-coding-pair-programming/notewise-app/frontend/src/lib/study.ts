import { getStoredAccessToken } from "@/components/auth-provider";

export interface Course {
  id: string;
  name: string;
  exam_date: string | null;
  daily_minutes: number;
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

export interface StudyPlan {
  topics: StudyTopic[];
  days: { date: string; tasks: { topic: StudyTopic; minutes: number; reason: string }[] }[];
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

export function planHref(courseId: string) {
  return `/dashboard/plan?course=${encodeURIComponent(courseId)}`;
}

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
  if (!token) throw new Error("Sign in to access your study workspace.");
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
    const fallback = response.status === 401 ? "Your session has expired. Sign in again." : "Could not update your study workspace.";
    throw new Error(typeof payload?.detail === "string" ? payload.detail : fallback);
  }
  return payload as T;
}

export const linkClass = "font-semibold text-brand hover:underline";
export const buttonClass = "rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
export const inputClass = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
