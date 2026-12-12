"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { inputClass, studyRequest, type Course, type CourseList } from "@/lib/study";
import { AppShell } from "@/components/app-shell";
import { getGuestToken, getStoredAccessToken, useAuth } from "@/components/auth-provider";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const MAX_UPLOAD_SIZE = 20 * 1024 * 1024;

interface DocumentItem {
  id: string;
  title: string;
  file_type: "pdf" | "docx" | "txt";
  status: "processing" | "ready" | "failed";
  created_at: string;
  chunk_count: number;
}

interface UploadProgress {
  fileName: string;
  percent: number;
  processing: boolean;
}

function isDocumentItem(value: unknown): value is DocumentItem {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "file_type" in value &&
    (value.file_type === "pdf" || value.file_type === "docx" || value.file_type === "txt") &&
    "status" in value &&
    (value.status === "processing" || value.status === "ready" || value.status === "failed") &&
    "created_at" in value &&
    typeof value.created_at === "string" &&
    "chunk_count" in value &&
    typeof value.chunk_count === "number"
  );
}

const materialErrors: Record<string, string> = {
  "A filename is required.": "Tệp cần có tên.",
  "Only PDF, DOCX and TXT files are supported.": "Chỉ hỗ trợ tệp PDF, DOCX và TXT.",
  "The uploaded file is not a valid PDF.": "Tệp đã chọn không phải PDF hợp lệ.",
  "Text files must contain UTF-8 text.": "Tệp TXT cần chứa văn bản UTF-8.",
  "Text files must use UTF-8 encoding.": "Hãy lưu tệp TXT bằng mã hóa UTF-8.",
  "The uploaded file exceeds the configured size limit.": "Tệp vượt quá dung lượng cho phép.",
  "The uploaded file is empty.": "Tệp đã tải lên đang rỗng.",
  "Course not found.": "Không tìm thấy môn học.",
  "Document storage is unavailable.": "Kho lưu tệp tạm thời gián đoạn. Hãy thử lại.",
  "Document not found.": "Không tìm thấy tài liệu.",
};

function getApiError(value: unknown): string {
  if (
    typeof value === "object" &&
    value !== null &&
    "detail" in value &&
    typeof value.detail === "string"
  ) {
    return materialErrors[value.detail] ?? value.detail;
  }
  return "Không thể thực hiện yêu cầu. Hãy thử lại.";
}

const guestUser = { id: "guest", email: "" };

export function MaterialsHub({ courseId }: { courseId?: string }) {
  const router = useRouter();
  const { user: account, isLoading, sessionError } = useAuth();
  const user = account ?? (getGuestToken() ? guestUser : null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [pickedCourse, setPickedCourse] = useState("");
  const [courseName, setCourseName] = useState("");
  const [creatingCourse, setCreatingCourse] = useState(false);
  const destination = courseId ?? pickedCourse;

  useEffect(() => {
    if (!account || courseId) return;
    const controller = new AbortController();
    studyRequest<CourseList>("/", undefined, controller.signal).then((data) => setCourses(data.courses))
      .catch(() => { if (!controller.signal.aborted) setError("Không thể tải danh sách môn."); });
    return () => controller.abort();
  }, [account, courseId]);

  async function createCourse(event: React.FormEvent) {
    event.preventDefault();
    if (creatingCourse || !courseName.trim()) return;
    setCreatingCourse(true);
    setError(null);
    try {
      const course = await studyRequest<Course>("/", { method: "POST", body: { name: courseName.trim() } });
      setCourses((items) => [...items, course]);
      setPickedCourse(course.id);
      setCourseName("");
    } catch {
      setError("Không thể tạo môn học. Hãy kiểm tra tên môn.");
    } finally {
      setCreatingCourse(false);
    }
  }

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user && !sessionError) {
      router.replace("/login");
    }
  }, [isLoading, router, sessionError, user]);

  const loadDocuments = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setIsLoadingDocuments(false);
      return;
    }
    setIsLoadingDocuments(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/materials/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiError(payload));
      }
      if (!Array.isArray(payload) || !payload.every(isDocumentItem)) {
        throw new Error("Phản hồi danh sách tài liệu không hợp lệ.");
      }
      setDocuments(payload);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải danh sách tài liệu.");
    } finally {
      setIsLoadingDocuments(false);
    }
  }, []);

  useEffect(() => {
    if (user && !courseId) {
      void loadDocuments();
    }
  }, [courseId, loadDocuments, user]);

  function uploadFile(file: File) {
    setError(null);
    if (!/\.(pdf|docx|txt)$/i.test(file.name)) {
      setError("Chọn tệp PDF, DOCX hoặc TXT.");
      return;
    }
    if (file.size === 0) {
      setError("Tệp đang rỗng. Hãy chọn tệp có nội dung.");
      return;
    }
    if (file.size > MAX_UPLOAD_SIZE) {
      setError("Dung lượng tệp tối đa 20 MB.");
      return;
    }

    const token = getStoredAccessToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    if (account && !destination) {
      setError("Hãy chọn hoặc tạo môn trước khi tải tài liệu.");
      return;
    }
    const request = new XMLHttpRequest();
    const body = new FormData();
    body.append("file", file);
    setUploadProgress({ fileName: file.name, percent: 0, processing: false });

    const query = destination ? `?course_id=${encodeURIComponent(destination)}` : "";
    request.open("POST", `${API_BASE_URL}/api/v1/materials/upload${query}`);
    request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setUploadProgress({
          fileName: file.name,
          percent: Math.min(99, Math.round((event.loaded / event.total) * 100)),
          processing: event.loaded === event.total,
        });
      }
    };
    request.onload = () => {
      let payload: unknown;
      try {
        payload = JSON.parse(request.responseText) as unknown;
      } catch {
        setError("Không đọc được phản hồi từ máy chủ.");
        setUploadProgress(null);
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        setUploadProgress(null);
        const message = getApiError(payload);
        if (courseId) setError(message);
        else void loadDocuments().finally(() => setError(message));
        return;
      }
      if (courseId) {
        router.push(`/dashboard/courses?course=${encodeURIComponent(courseId)}`);
        return;
      }
      setUploadProgress({ fileName: file.name, percent: 100, processing: false });
      void loadDocuments().finally(() => setUploadProgress(null));
    };
    request.onerror = () => {
      setError("Không thể kết nối máy chủ. Hãy kiểm tra mạng và thử lại.");
      setUploadProgress(null);
    };
    request.onabort = () => {
      setError("Đã hủy tải tệp.");
      setUploadProgress(null);
    };
    request.send(body);
  }

  function handleFileSelection(fileList: FileList | null) {
    const file = fileList?.item(0);
    if (file) {
      uploadFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function deleteDocument(document: DocumentItem) {
    if (!window.confirm(`Xóa "${document.title}" và các đoạn đã xử lý?`)) {
      return;
    }
    const token = getStoredAccessToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    setDeletingDocumentId(document.id);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/materials/${document.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
        throw new Error(getApiError(payload));
      }
      setDocuments((current) => current.filter((item) => item.id !== document.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Không thể xóa tệp.");
    } finally {
      setDeletingDocumentId(null);
    }
  }

  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
        <p className="text-sm font-medium text-slate-500" role={sessionError ? "alert" : "status"}>
          {sessionError ?? "Đang mở khu vực học tập…"}
        </p>
      </main>
    );
  }

  return (
    <AppShell>
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {courseId ? "Tải tài liệu lên" : "Kho tài liệu"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Tải tài liệu để hỏi đáp có nguồn và luyện tập theo từng phần.
          </p>
        </div>
        {!courseId && <span className="inline-flex w-fit rounded bg-indigo-50 px-3 py-1.5 text-sm font-medium text-brand">{documents.length} tài liệu</span>}
      </section>

      {courseId && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md bg-indigo-50 p-4 text-sm">
          <p>Tệp sẽ được thêm trực tiếp vào môn đã chọn.</p>
          <Link href={`/dashboard/courses?course=${encodeURIComponent(courseId)}`}
            className="font-semibold text-brand">Về môn học</Link>
        </div>
      )}

      <section className="mt-8">
        {account && !courseId && (
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="grid min-w-52 gap-2 text-sm font-semibold">Môn học
              <select className={inputClass} value={pickedCourse} disabled={Boolean(uploadProgress)}
                onChange={(event) => setPickedCourse(event.target.value)}>
                <option value="">Chọn môn</option>
                {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
              </select>
            </label>
            {courses.length === 0 && (
              <form className="flex flex-wrap items-end gap-2" onSubmit={createCourse}>
                <label className="grid gap-2 text-sm font-semibold">Tên môn mới
                  <input className={inputClass} value={courseName} maxLength={100}
                    onChange={(event) => setCourseName(event.target.value)} required />
                </label>
                <button className="rounded-md bg-brand px-4 py-2 font-semibold text-white" disabled={creatingCourse}>Tạo môn</button>
              </form>
            )}
          </div>
        )}
        <label
          htmlFor="material-upload"
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            handleFileSelection(event.dataTransfer.files);
          }}
          className={`flex min-h-56 cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition sm:min-h-64 ${
            isDragging
              ? "border-brand bg-indigo-50"
              : "border-slate-300 bg-white hover:border-indigo-300 hover:bg-indigo-50/40"
          } ${uploadProgress ? "pointer-events-none opacity-70" : ""}`}
        >
          <span
            aria-hidden="true"
            className="grid h-14 w-14 place-items-center rounded-lg bg-indigo-50 text-2xl text-brand"
          >
            ↑
          </span>
          <span className="mt-5 text-lg font-semibold text-ink">
            Kéo thả tài liệu vào đây
          </span>
          <span className="mt-2 text-sm text-slate-500">
            hoặc <span className="font-semibold text-accent">chọn tệp</span> từ thiết bị
          </span>
          <span className="mt-3 text-xs text-slate-400">PDF, DOCX hoặc TXT · Tối đa 20 MB</span>
          <input
            ref={fileInputRef}
            id="material-upload"
            type="file"
            accept=".pdf,.docx,.txt"
            className="sr-only"
            disabled={Boolean(uploadProgress)}
            onChange={(event) => handleFileSelection(event.currentTarget.files)}
          />
        </label>
        {uploadProgress && (
          <div
            className="mt-4 rounded-md border border-indigo-100 bg-white p-4"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="truncate font-medium text-ink">{uploadProgress.fileName}</span>
              <span className="shrink-0 text-slate-500">
                {uploadProgress.processing
                  ? "Đang xử lý tài liệu…"
                  : `${uploadProgress.percent}%`}
              </span>
            </div>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-indigo-100"
              role="progressbar"
              aria-label="Tiến độ tải và xử lý tài liệu"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={uploadProgress.processing ? undefined : uploadProgress.percent}
            >
              <div
                className={`h-full rounded-full bg-brand transition-all duration-300 ${uploadProgress.processing ? "motion-safe:animate-pulse" : ""}`}
                style={{ width: uploadProgress.processing ? "100%" : `${uploadProgress.percent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {uploadProgress.processing
                ? "Đang trích xuất và lập chỉ mục nội dung"
                : "Đang tải tệp lên"}
            </p>
          </div>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
      </section>

      {!courseId && <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink">Tài liệu đã tải</h2>
            <p className="mt-1 text-sm text-slate-500">
              Danh sách tệp và trạng thái xử lý.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDocuments()}
            disabled={isLoadingDocuments}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-brand transition hover:bg-indigo-50 disabled:opacity-50"
          >
            Làm mới
          </button>
        </div>

        {isLoadingDocuments ? (
          <div className="rounded-lg border border-line bg-white px-6 py-12 text-center text-sm text-slate-500">
            Đang tải tài liệu…
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-lg border border-line bg-white px-6 py-12 text-center">
            <p className="font-semibold text-ink">Kho tài liệu đang trống</p>
            <p className="mt-2 text-sm text-slate-500">
              Tải PDF, DOCX hoặc TXT để bắt đầu.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
            <ul className="divide-y divide-slate-100">
              {documents.map((document) => (
                <li
                  key={document.id}
                  className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span
                      aria-hidden="true"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-slate-100 text-xs font-bold uppercase text-slate-600"
                    >
                      {document.file_type}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{document.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {new Date(document.created_at).toLocaleDateString("vi-VN", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                        {document.status === "ready" &&
                          ` · ${document.chunk_count} đoạn`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                        document.status === "ready"
                          ? "bg-emerald-50 text-emerald-700"
                          : document.status === "failed"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          document.status === "ready"
                            ? "bg-emerald-500"
                            : document.status === "failed"
                              ? "bg-rose-500"
                              : "animate-pulse bg-amber-500"
                        }`}
                      />
                      {document.status === "ready"
                        ? "Sẵn sàng"
                        : document.status === "failed"
                          ? "Thất bại"
                          : "Đang xử lý"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteDocument(document)}
                      disabled={deletingDocumentId === document.id}
                      aria-label={`Xóa ${document.title}`}
                      className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-100 disabled:opacity-50"
                    >
                      {deletingDocumentId === document.id ? "Đang xóa…" : "Xóa"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>}
    </AppShell>
  );
}
