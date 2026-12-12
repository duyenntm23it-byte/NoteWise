"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { ChatHistory, isConversation, type ConversationSummary } from "@/components/chat-history";
import { getGuestToken, getStoredAccessToken, useAuth } from "@/components/auth-provider";
import { inputClass, studyRequest, type Course, type CourseList } from "@/lib/study";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface DocumentItem {
  id: string;
  title: string;
  status: "processing" | "ready" | "failed";
  chunk_count: number;
}

interface Citation {
  reference: number;
  document_id: string;
  document_title: string;
  chunk_index: number;
  page_number: number | null;
  content: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  generalKnowledge?: string;
}

function isDocumentItem(value: unknown): value is DocumentItem {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "status" in value &&
    (value.status === "ready" || value.status === "processing" || value.status === "failed") &&
    "chunk_count" in value &&
    typeof value.chunk_count === "number"
  );
}

function isCitation(value: unknown): value is Citation {
  return (
    typeof value === "object" &&
    value !== null &&
    "reference" in value &&
    typeof value.reference === "number" &&
    "document_id" in value &&
    typeof value.document_id === "string" &&
    "document_title" in value &&
    typeof value.document_title === "string" &&
    "chunk_index" in value &&
    typeof value.chunk_index === "number" &&
    "page_number" in value &&
    (typeof value.page_number === "number" || value.page_number === null) &&
    "content" in value &&
    typeof value.content === "string"
  );
}

function getApiError(value: unknown): string {
  if (
    typeof value === "object" &&
    value !== null &&
    "detail" in value &&
    typeof value.detail === "string"
  ) {
    return value.detail;
  }
  return "Không thể thực hiện yêu cầu. Hãy thử lại.";
}

interface ChatAnswer {
  answer: string;
  citations: Citation[];
  general_knowledge?: string | null;
  conversation?: ConversationSummary;
  history_save_failed?: boolean;
}

interface SavedExchange {
  question: string;
  response: ChatAnswer;
}

interface SavedConversation extends ConversationSummary {
  course_id: string | null;
  document_ids: string[];
  use_general_knowledge: boolean;
  exchanges: SavedExchange[];
}

function isAnswer(value: unknown): value is ChatAnswer {
  return (
    typeof value === "object" &&
    value !== null &&
    "answer" in value &&
    typeof value.answer === "string" &&
    "citations" in value &&
    Array.isArray(value.citations) &&
    value.citations.every(isCitation) &&
    (!("general_knowledge" in value) || value.general_knowledge === null || typeof value.general_knowledge === "string") &&
    (!("conversation" in value) || isConversation(value.conversation)) &&
    (!("history_save_failed" in value) || typeof value.history_save_failed === "boolean")
  );
}

function isSavedExchange(value: unknown): value is SavedExchange {
  return typeof value === "object" && value !== null && "question" in value &&
    typeof value.question === "string" && "response" in value && isAnswer(value.response);
}

function isSavedConversation(value: unknown): value is SavedConversation {
  return isConversation(value) && "course_id" in value &&
    (value.course_id === null || typeof value.course_id === "string") &&
    "document_ids" in value && Array.isArray(value.document_ids) &&
    value.document_ids.every((id: unknown) => typeof id === "string") &&
    "use_general_knowledge" in value && typeof value.use_general_knowledge === "boolean" &&
    "exchanges" in value && Array.isArray(value.exchanges) && value.exchanges.every(isSavedExchange);
}

function assistantMessage(id: string, answer: ChatAnswer): ChatMessage {
  return {
    id, role: "assistant", content: answer.answer, citations: answer.citations,
    generalKnowledge: answer.general_knowledge ?? undefined,
  };
}

async function requestConversation(path = "", signal?: AbortSignal): Promise<unknown> {
  const token = getStoredAccessToken();
  const response = await fetch(`${API_BASE_URL}/api/v1/rag/conversations${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!response.ok) throw new Error("Không thể tải lịch sử trò chuyện.");
  return response.json();
}

const guestUser = { id: "guest", email: "" };

export function ChatWorkspace() {
  const searchParams = useSearchParams();
  return <CourseChat key={searchParams.toString()} searchParams={searchParams} />;
}

function CourseChat({ searchParams }: { searchParams: ReturnType<typeof useSearchParams> }) {
  const router = useRouter();
  const requestedDocumentId = searchParams.get("document");
  const requestedCourseId = searchParams.get("course");
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState<string | null>(requestedCourseId);
  const [useGeneralKnowledge, setUseGeneralKnowledge] = useState(false);
  const activeCourse = courses.find(({ id }) => id === courseId);
  const requestedQuestion = searchParams.get("q");
  const { user: account, isLoading, sessionError } = useAuth();
  const user = account ?? (getGuestToken() ? guestUser : null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [restoredScope, setRestoredScope] = useState<Pick<SavedConversation, "course_id"> | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);

  const transcript = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const latestDocumentLoad = useRef(0);

  const loadHistory = useCallback(async (signal?: AbortSignal) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const data = await requestConversation("", signal);
      if (!Array.isArray(data) || !data.every(isConversation)) throw new Error();
      if (!signal?.aborted) setConversations((current) => {
        const merged = [...current, ...data.filter((item) => !current.some(({ id }) => id === item.id))];
        return merged.sort((left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at));
      });
    } catch {
      if (!signal?.aborted) setHistoryError("Không thể tải lịch sử trò chuyện.");
    } finally {
      if (!signal?.aborted) setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    void loadHistory(controller.signal);
    return () => controller.abort();
  }, [account, loadHistory]);

  async function openConversation(id: string) {
    setOpeningId(id);
    setHistoryError(null);
    try {
      const saved = await requestConversation(`/${encodeURIComponent(id)}`);
      if (!isSavedConversation(saved)) throw new Error();
      setConversationId(saved.id);
      setIsLoadingDocuments(true);
      setRestoredScope({ course_id: saved.course_id });
      setCourseId(saved.course_id);
      setSelectedDocumentIds(saved.document_ids);
      setUseGeneralKnowledge(saved.use_general_knowledge);
      setQuestion("");
      setError(null);
      setActiveCitation(null);
      followLatest.current = true;
      setMessages(saved.exchanges.flatMap(({ question, response }, index) => [
        { id: `${saved.id}-${index}-user`, role: "user", content: question, citations: [] },
        assistantMessage(`${saved.id}-${index}-assistant`, response),
      ]));
    } catch {
      setHistoryError("Không thể mở cuộc trò chuyện. Hãy thử lại.");
    } finally {
      setOpeningId(null);
    }
  }

  function newConversation() {
    setConversationId(null);
    setMessages([]);
    setQuestion("");
    setError(null);
    setActiveCitation(null);
    followLatest.current = true;
    document.getElementById("chat-question")?.focus();
  }

  useEffect(() => {
    const container = transcript.current;
    if (container && followLatest.current) container.scrollTop = container.scrollHeight;
  }, [messages, isSending]);

  const readyDocuments = useMemo(
    () => documents.filter((document) => document.status === "ready"),
    [documents],
  );

  useEffect(() => {
    if (!isLoading && !user && !sessionError) {
      router.replace("/login");
    }
  }, [isLoading, router, sessionError, user]);

  const loadDocuments = useCallback(async () => {
    const request = ++latestDocumentLoad.current;
    const token = getStoredAccessToken();
    if (!token) {
      setIsLoadingDocuments(false);
      return;
    }
    setIsLoadingDocuments(true);
    try {
      const [response, courseData] = await Promise.all([
        fetch(`${API_BASE_URL}/api/v1/materials/`, { headers: { Authorization: `Bearer ${token}` } }),
        studyRequest<CourseList>("/"),
      ]);
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiError(payload));
      }
      if (!Array.isArray(payload) || !payload.every(isDocumentItem)) {
        throw new Error("Phản hồi danh sách tài liệu không hợp lệ.");
      }
      if (request !== latestDocumentLoad.current) return;
      const requestedSource = restoredScope ? null : requestedDocumentId;
      const targetCourse = restoredScope ? restoredScope.course_id : requestedCourseId;
      const resolvedCourseId = targetCourse ?? courseData.materials.find(({ id }) => id === requestedSource)?.course_id ?? null;
      const allowedIds = new Set(courseData.materials.filter((item) => resolvedCourseId
        ? item.course_id === resolvedCourseId : item.id === requestedSource).map(({ id }) => id));
      const scoped = resolvedCourseId || requestedSource ? payload.filter((item) => allowedIds.has(item.id)) : payload;
      setCourses(courseData.courses);
      setCourseId(resolvedCourseId);
      setDocuments(scoped);
      setSelectedDocumentIds((current) => {
        const readyIds = new Set(
          scoped.filter((document) => document.status === "ready")
            .map((document) => document.id),
        );
        if (requestedSource && current.length === 0) {
          return readyIds.has(requestedSource) ? [requestedSource] : [];
        }
        const stillReady = current.filter((id) => readyIds.has(id));
        if (restoredScope) return stillReady;
        return stillReady.length > 0
          ? stillReady
          : resolvedCourseId || readyIds.size === 1 ? Array.from(readyIds) : [];
      });
    } catch (loadError) {
      if (request !== latestDocumentLoad.current) return;
      setError(loadError instanceof Error ? loadError.message : "Không thể tải danh sách tài liệu.");
    } finally {
      if (request === latestDocumentLoad.current) setIsLoadingDocuments(false);
    }
  }, [restoredScope, requestedDocumentId, requestedCourseId]);

  useEffect(() => {
    if (requestedQuestion) {
      setQuestion(requestedQuestion.slice(0, 1000));
    }
  }, [requestedQuestion]);

  useEffect(() => {
    if (user) {
      void loadDocuments();
    }
  }, [loadDocuments, user]);

  function toggleDocument(documentId: string) {
    setSelectedDocumentIds((current) =>
      current.includes(documentId)
        ? current.filter((id) => id !== documentId)
        : [...current, documentId],
    );
  }

  async function sendQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || isSending || openingId) {
      return;
    }
    if (isLoadingDocuments) return;
    if (selectedDocumentIds.length === 0 && !useGeneralKnowledge) {
      setError("Chọn ít nhất một tệp sẵn sàng để hỏi đáp.");
      return;
    }
    const token = getStoredAccessToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmedQuestion,
      citations: [],
    };
    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setError(null);
    followLatest.current = true;
    setIsSending(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/rag/query`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: trimmedQuestion,
          ...(account && { save_conversation: true, conversation_id: conversationId }),
          document_ids: selectedDocumentIds,
          course_id: activeCourse?.id,
          use_general_knowledge: useGeneralKnowledge,
          history: activeCourse || useGeneralKnowledge ? messages.slice(-6).map(({ role, content, generalKnowledge }) => ({
            role, content: [content, generalKnowledge].filter(Boolean).join("\n").slice(0, 2000),
          })) : [],
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiError(payload));
      }
      if (!isAnswer(payload)) {
        throw new Error("Phản hồi câu trả lời không hợp lệ.");
      }
      setMessages((current) => [...current, assistantMessage(crypto.randomUUID(), payload)]);
      if (payload.conversation) {
        const saved = payload.conversation;
        setConversationId(saved.id);
        setConversations((current) => [saved, ...current.filter(({ id }) => id !== saved.id)]);
        setHistoryError(null);
      } else if (payload.history_save_failed) {
        setHistoryError("Câu trả lời này chưa được lưu vào lịch sử.");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không thể lấy câu trả lời. Hãy thử lại.");
    } finally {
      setIsSending(false);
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
      {courseId && (
        <Link href={`/dashboard/courses?course=${encodeURIComponent(courseId)}`}
          className="mb-4 inline-block text-sm font-semibold text-brand">Về môn học</Link>
      )}
      <section className="mb-7">
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Hỏi đáp tài liệu
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          Đặt câu hỏi và mở đoạn nguồn được trích dẫn trong câu trả lời.
        </p>
      </section>

      <div className="grid gap-5 lg:h-[max(24rem,calc(100dvh-16rem))] lg:grid-cols-[270px_minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col gap-4">
          {account && <ChatHistory conversations={conversations} activeId={conversationId}
            openingId={openingId} loading={historyLoading} error={historyError}
            disabled={isSending || openingId !== null} onNew={newConversation}
            onOpen={(id) => void openConversation(id)} onRetry={() => void loadHistory()} />}
        <aside className="min-h-0 max-h-72 overflow-y-auto overscroll-contain rounded-lg border border-line bg-white p-5 shadow-sm lg:max-h-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-ink">Tài liệu nguồn</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Chọn tài liệu để hỏi đáp. Bạn có thể lọc theo môn.</p>
            </div>
            <button
              type="button"
              onClick={() => void loadDocuments()}
              disabled={isLoadingDocuments}
              aria-label="Làm mới tài liệu"
              className="rounded-lg px-2 py-1 text-sm font-semibold text-brand hover:bg-indigo-50 disabled:opacity-50"
            >
              ↻
            </button>
          </div>

          <label className="mt-4 grid gap-1 text-sm font-semibold">
            Môn học
            <select className={inputClass} value={activeCourse?.id ?? ""} disabled={isLoadingDocuments || isSending}
              onChange={(event) => router.push(event.target.value ? `/dashboard/chat?course=${encodeURIComponent(event.target.value)}` : "/dashboard/chat")}>
              <option value="">Tất cả tài liệu</option>
              {courses.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {isLoadingDocuments ? (
            <p className="mt-6 text-sm text-slate-500" role="status">
              Đang tải tài liệu…
            </p>
          ) : readyDocuments.length === 0 ? (
            <div className="mt-6 rounded-md bg-slate-50 p-4">
              <p className="text-sm font-medium text-ink">Chưa có tài liệu sẵn sàng</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Tải PDF, DOCX hoặc TXT để bắt đầu hỏi đáp.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-5 space-y-2">
                {readyDocuments.map((document) => (
                  <label
                    key={document.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition ${
                      selectedDocumentIds.includes(document.id)
                        ? "border-indigo-200 bg-indigo-50/70"
                        : "border-slate-100 hover:border-line hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedDocumentIds.includes(document.id)}
                      onChange={() => toggleDocument(document.id)}
                      disabled={isSending}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">
                        {document.title}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {document.chunk_count} đoạn
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-4 text-xs text-slate-400">
                Đã chọn {selectedDocumentIds.length} tệp
              </p>
            </>
          )}
        </aside>
        </div>

        <section className="flex h-[max(24rem,72dvh)] min-h-0 flex-col overflow-hidden lg:h-full rounded-lg border border-line bg-white shadow-sm">
          <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <span className="grid h-10 w-10 place-items-center rounded-md bg-indigo-50 text-lg text-brand">
              ✳
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Trợ lý NoteWise</h2>
              <p className="mt-0.5 text-xs text-slate-500">{useGeneralKnowledge ? "Trả lời từ tài liệu và kiến thức chung" : "Trả lời từ tài liệu đã chọn"}</p>
            </div>
          </header>

          <div
            ref={transcript}
            onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
              followLatest.current = scrollHeight - scrollTop - clientHeight <= 48;
            }}
            className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain bg-slate-50/60 px-4 py-6 [scrollbar-gutter:stable] sm:px-7"
            role="log"
            tabIndex={0}
            aria-live="polite"
            aria-label="Cuộc hỏi đáp"
          >
            {messages.length === 0 ? (
              <div className="grid min-h-full place-items-center">
                <div className="max-w-sm text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-lg bg-indigo-100 text-2xl text-brand">
                    ✦
                  </span>
                  <h3 className="mt-5 text-lg font-semibold text-ink">Bạn muốn hỏi gì về tài liệu?</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Chọn một hoặc nhiều tệp và nhập câu hỏi.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <article
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-100 text-sm text-brand">
                      ✳
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] rounded-lg px-4 py-3 text-sm leading-6 sm:max-w-[78%] ${
                      message.role === "user"
                        ? "rounded-br-md bg-brand text-white"
                        : "rounded-bl-md border border-slate-100 bg-white text-slate-700 shadow-sm"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    {message.generalKnowledge && (
                      <section className="mt-3 border-t border-line pt-3">
                        <h3 className="font-bold text-brand">Kiến thức chung</h3>
                        <p className="mt-1 whitespace-pre-wrap break-words">{message.generalKnowledge}</p>
                      </section>
                    )}
                    {message.role === "assistant" && message.citations.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                        {message.citations.map((citation) => (
                          <button
                            key={`${citation.document_id}-${citation.chunk_index}`}
                            type="button"
                            onClick={() => setActiveCitation(citation)}
                            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                            aria-label={`Xem trích dẫn [${citation.reference}] từ ${citation.document_title}, đoạn ${citation.chunk_index + 1}`}
                          >
                            <span>[{citation.reference}]</span>
                            <span className="truncate">{citation.document_title}</span>
                            <span>· §{citation.chunk_index + 1}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {message.role === "user" && (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-200 text-xs font-semibold uppercase text-slate-600">
                      {user.email.slice(0, 1)}
                    </span>
                  )}
                </article>
              ))
            )}
            {isSending && (
              <div className="flex items-center gap-3" role="status">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-100 text-sm text-brand">
                  ✳
                </span>
                <p className="rounded-lg rounded-bl-md border border-slate-100 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                  Đang tìm trong tài liệu…
                </p>
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="mx-5 mt-3 rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </p>
          )}
          <form onSubmit={sendQuestion} className="shrink-0 border-t border-slate-100 bg-white p-4 sm:p-5">
            <div className="mb-3">
              <label className="flex items-center gap-2 text-sm font-medium text-brand">
                <input type="checkbox" className="size-4 shrink-0 accent-indigo-600" checked={useGeneralKnowledge}
                  disabled={isSending}
                  onChange={(event) => setUseGeneralKnowledge(event.target.checked)} />
                Giải thích thêm bằng kiến thức chung
              </label>
            </div>
            <label htmlFor="chat-question" className="sr-only">
              Câu hỏi về tài liệu đã chọn
            </label>
            <div className="flex items-end gap-3 rounded-lg border border-line bg-slate-50 p-2 pl-4 transition focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-50">
              <textarea
                id="chat-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder="Nhập câu hỏi về tài liệu…"
                className="max-h-32 min-h-10 min-w-0 flex-1 resize-y bg-transparent py-2 text-sm text-ink outline-none placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={isSending || openingId !== null || isLoadingDocuments || question.trim().length === 0}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand text-lg text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Gửi câu hỏi"
              >
                ↑
              </button>
            </div>
          </form>
        </section>
      </div>

      {activeCitation && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/30"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setActiveCitation(null);
            }
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="citation-title"
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                  Đoạn trích nguồn
                </p>
                <h2 id="citation-title" className="mt-1 truncate text-lg font-semibold text-ink">
                  {activeCitation.document_title}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Đoạn {activeCitation.chunk_index + 1}
                  {activeCitation.page_number !== null && ` · Trang ${activeCitation.page_number}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCitation(null)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-ink focus:outline-none focus:ring-4 focus:ring-indigo-100"
                aria-label="Đóng trích dẫn"
              >
                ✕
              </button>
            </header>
            <div className="flex-1 overflow-y-auto p-6">
              <p className="whitespace-pre-wrap break-words rounded-lg border border-indigo-100 bg-indigo-50/50 p-5 text-sm leading-7 text-slate-700">
                {activeCitation.content}
              </p>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
