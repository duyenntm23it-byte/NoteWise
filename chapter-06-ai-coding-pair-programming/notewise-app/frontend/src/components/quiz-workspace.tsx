"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { getGuestToken, getStoredAccessToken, useAuth } from "@/components/auth-provider";
import { QuizSourcePanel, type QuizSource } from "@/components/quiz-source-panel";
import { clearQuizDraft, createQuizDraft, readQuizDraft, updateQuizDraft, type QuizProgress } from "@/lib/quiz-draft";
import { completeReview, loadQuizLibrary, missedQuestions, quizApiUrl, quizLibraryHref, type QuizSummary } from "@/lib/quiz-library";
import { buttonClass, courseHref, inputClass, secondaryButton, sourceLabel, studyRequest, type CourseList, type PracticeTarget } from "@/lib/study";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface DocumentItem {
  id: string;
  title: string;
  status: "processing" | "ready" | "failed";
  chunk_count: number;
}

interface QuizQuestion {
  id: string;
  position: number;
  question_text: string;
  options: string[];
}

interface QuizDetail {
  id: string;
  title: string;
  total_questions: number;
  questions: QuizQuestion[];
}

interface QuestionResult extends Omit<QuizQuestion, "id"> {
  question_id: string;
  selected_index: number | null;
  correct_answer: number;
  is_correct: boolean;
  explanation: string;
  source_document_title: string;
  source_document_id?: string | null;
  source_chunk_index: number | null;
  source_page_number: number | null;
  citations?: Array<{
    document_title: string;
    page_number: number | null;
    chunk_index: number;
    quote: string;
  }>;
}

interface QuizAttempt {
  attempt_id?: string | null;
  score: number;
  total: number;
  results: QuestionResult[];
}

interface DraftQuestion {
  question_text: string;
  options: string[];
  correct_answer: number | null;
  source_page_number: number | null;
}

type QuizView = "library" | "play" | "result";
type QuizOpenMode = "play" | "review" | "result";

const emptyProgress: QuizProgress = { answers: {}, flaggedQuestions: [], currentIndex: 0 };

function setQuizLocation(mode: "play" | "result", quizId: string) {
  const url = new URL(window.location.href);
  for (const param of ["play", "result", "review", "new"]) url.searchParams.delete(param);
  url.searchParams.set(mode, quizId);
  window.history.replaceState(null, "", url);
}

function shuffleQuestions(questions: QuizQuestion[]) {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function reviewQuiz(quiz: QuizDetail, attempt: QuizAttempt): QuizDetail {
  const missed = new Set(attempt.results.filter((item) => !item.is_correct).map((item) => item.question_id));
  const questions = quiz.questions.filter(({ id }) => missed.has(id));
  return { ...quiz, questions, total_questions: questions.length };
}

function courseFilterKey(name: string) {
  return `name:${name.trim().normalize("NFC").toLocaleLowerCase("vi")}`;
}

function groupQuizLibrary(quizzes: QuizSummary[], courseKeys: Map<string, string>) {
  const courses = new Map<string, { name: string; groups: Map<string, { name: string; quizzes: QuizSummary[] }> }>();
  for (const quiz of quizzes) {
    const courseId = courseKeys.get(quiz.course_id ?? "") ?? quiz.course_id ?? "";
    const course = courses.get(courseId) ?? { name: quiz.course_name ?? "Chưa gắn môn", groups: new Map() };
    const groupId = quiz.kind === "exam_multi" ? "exams" : quiz.document_id ?? quiz.id;
    const group = course.groups.get(groupId) ?? {
      name: quiz.kind === "exam_multi" ? "Đề thi thử nhiều tài liệu" : quiz.document_title ?? "Bài luyện", quizzes: [],
    };
    group.quizzes.push(quiz);
    course.groups.set(groupId, group);
    courses.set(courseId, course);
  }
  return Array.from(courses.entries());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDocumentItem(value: unknown): value is DocumentItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    (value.status === "ready" || value.status === "processing" || value.status === "failed") &&
    typeof value.chunk_count === "number"
  );
}

function isQuizQuestion(value: unknown): value is QuizQuestion {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.position === "number" &&
    typeof value.question_text === "string" &&
    Array.isArray(value.options) &&
    value.options.length === 4 &&
    value.options.every((option) => typeof option === "string")
  );
}

function isQuizDetail(value: unknown): value is QuizDetail {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.total_questions === "number" &&
    Array.isArray(value.questions) &&
    value.questions.every(isQuizQuestion)
  );
}

function isQuestionResult(value: unknown): value is QuestionResult {
  return (
    isRecord(value) &&
    typeof value.question_id === "string" &&
    typeof value.position === "number" &&
    typeof value.question_text === "string" &&
    Array.isArray(value.options) &&
    value.options.length === 4 &&
    value.options.every((option) => typeof option === "string") &&
    (value.selected_index === null || typeof value.selected_index === "number") &&
    typeof value.correct_answer === "number" &&
    typeof value.is_correct === "boolean" &&
    typeof value.explanation === "string" &&
    typeof value.source_document_title === "string" &&
    (value.source_document_id == null || typeof value.source_document_id === "string") &&
    (typeof value.source_chunk_index === "number" || value.source_chunk_index === null) &&
    (typeof value.source_page_number === "number" || value.source_page_number === null)
  );
}

function isQuizAttempt(value: unknown): value is QuizAttempt {
  return (
    isRecord(value) &&
    typeof value.score === "number" &&
    typeof value.total === "number" &&
    Array.isArray(value.results) &&
    value.results.every(isQuestionResult)
  );
}

async function readPayload(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getApiError(value: unknown, statusCode?: number): string {
  if (statusCode === 429) {
    return "Gemini đang nhận quá nhiều yêu cầu. Hãy chờ một lúc rồi thử lại.";
  }
    if (statusCode === 401) {
    return "Phiên đã hết hạn. Hãy đăng nhập lại.";
  }
  if (statusCode === 503) {
    return "Tính năng tạo quiz tạm thời gián đoạn. Hãy thử lại sau.";
  }
  if (statusCode === 502) {
    return "AI chưa tạo được quiz hợp lệ. Hãy thử lại.";
  }
  if (isRecord(value) && typeof value.detail === "string") {
    return value.detail;
  }
  return "Không thể thực hiện yêu cầu. Hãy thử lại.";
}

const guestUser = { id: "guest", email: "" };

export function QuizWorkspace({ practice, documentId, courseId, initialQuiz, initialCreate }: {
  practice?: PracticeTarget;
  documentId?: string;
  courseId?: string;
  initialCreate?: boolean;
  initialQuiz?: { id: string; mode: QuizOpenMode };
}) {
  const initialQuizId = initialQuiz?.id;
  const initialMode = initialQuiz?.mode;
  const isFocusedPractice = Boolean(practice);
  const router = useRouter();
  const { user: account, isLoading, sessionError } = useAuth();
  const accountId = account?.id;
  const user = account ?? (getGuestToken() ? guestUser : null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const [uploadedExamId, setUploadedExamId] = useState<string | null>(null);
  const [numQuestions, setNumQuestions] = useState("10");
  const [extraSources, setExtraSources] = useState<string[]>([]);
  const [courseMaterials, setCourseMaterials] = useState<CourseList["materials"]>([]);
  const [courses, setCourses] = useState<CourseList["courses"]>([]);
  const [quizCourseId, setQuizCourseId] = useState(courseId ?? "");
  const [newCourseName, setNewCourseName] = useState("");
  const [isCreatingCourse, setIsCreatingCourse] = useState(false);
  const [courseFilter, setCourseFilter] = useState("all");
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const groupStorageKey = `notewise.quiz-groups.v1.${accountId ?? "guest"}`;
  const [courseEdit, setCourseEdit] = useState<{ quizId: string; courseId: string } | null>(null);
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [mode, setMode] = useState<"ai" | "import">("ai");
  const [draft, setDraft] = useState<DraftQuestion[] | null>(null);
  const [importStats, setImportStats] = useState("");
  const [original, setOriginal] = useState<{ quiz: QuizDetail; attempt: QuizAttempt } | null>(null);
  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [progress, setProgress] = useState<QuizProgress>(emptyProgress);
  const [draftId, setDraftId] = useState<string | null>(null);
  const { answers, flaggedQuestions, currentIndex } = progress;
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [selectedSource, setSelectedSource] = useState<{ attempt: QuizAttempt; source: QuizSource } | null>(null);
  const openSource = selectedSource && selectedSource.attempt === attempt ? selectedSource.source : null;
  const [view, setView] = useState<QuizView>("library");
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isOpeningQuiz, setIsOpeningQuiz] = useState(false);
  const [deletingQuizId, setDeletingQuizId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(Boolean(!initialQuiz && (initialCreate || (documentId && !practice))));
  const [error, setError] = useState<string | null>(null);
  const [focusedQuizId, setFocusedQuizId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(groupStorageKey) ?? "[]");
      setExpandedGroups(Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string") : []);
    } catch {
      setExpandedGroups([]);
    }
  }, [groupStorageKey]);

  function toggleGroup(key: string) {
    const next = expandedGroups.includes(key)
      ? expandedGroups.filter((item) => item !== key)
      : [...expandedGroups, key];
    setExpandedGroups(next);
    try {
      sessionStorage.setItem(groupStorageKey, JSON.stringify(next));
    } catch {
      // Groups can still be toggled in the current view.
    }
  }

  const readyDocuments = useMemo(
    () => documents.filter((document) =>
      document.status === "ready" && (!documentId || document.id === documentId || document.id === uploadedExamId) &&
      (documentId || !courseId || courseMaterials.some((item) =>
        item.id === document.id && item.course_id === courseId))
    ),
    [documents, documentId, uploadedExamId, courseId, courseMaterials],
  );
  const sourceCourse = courseMaterials.find(({ id }) => id === selectedDocumentId)?.course_id;
  const sourceOptions = mode === "ai" ? readyDocuments
    : readyDocuments.filter((document) => /\.pdf$/i.test(document.title));
  const needsCourse = Boolean(account && (mode === "import" || !sourceCourse) && !quizCourseId);
  const chosenSource = sourceOptions.find(({ id }) => id === selectedDocumentId);
  const additionalPdfs = sourceCourse ? documents.filter((doc) =>
    doc.id !== selectedDocumentId && doc.status === "ready" &&
    courseMaterials.some((item) => item.id === doc.id && item.course_id === sourceCourse)
  ) : [];
  const currentQuestion = quiz?.questions[currentIndex];
  const isCurrentQuestionFlagged = currentQuestion ? flaggedQuestions.includes(currentQuestion.id) : false;
  const focusDocument = readyDocuments.find(({ id }) => id === practice?.document_id);
  const filterCourses = new Map(courses.map(({ id, name }) => [id, name]));
  for (const { course_id, course_name } of quizzes) {
    if (course_id && course_name && !filterCourses.has(course_id)) {
      filterCourses.set(course_id, course_name);
    }
  }
  const courseKeys = new Map([...filterCourses].map(([id, name]) => [id, courseFilterKey(name)]));
  const filterOptions = new Map<string, string>();
  for (const name of filterCourses.values()) {
    const key = courseFilterKey(name);
    if (!filterOptions.has(key)) filterOptions.set(key, name);
  }
  const visibleQuizzes = quizzes.filter((item) => courseId
    ? item.course_id === courseId
    : courseFilter === "all" ||
      (courseKeys.get(item.course_id ?? "") ?? item.course_id ?? "") === courseFilter);

  useEffect(() => {
    if (!isLoading && !user && !sessionError) {
      router.replace("/login");
    }
  }, [isLoading, router, sessionError, user]);

  const loadLibrary = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setIsLoadingLibrary(false);
      return;
    }
    setIsLoadingLibrary(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [documentsResponse, library, courseData] = await Promise.all([
        fetch(`${API_BASE_URL}/api/v1/materials/`, { headers }),
        loadQuizLibrary(),
        studyRequest<CourseList>("/").catch(() => null),
      ]);
      const documentsPayload = await readPayload(documentsResponse);
      if (!documentsResponse.ok) {
        throw new Error(getApiError(documentsPayload, documentsResponse.status));
      }
      if (!Array.isArray(documentsPayload) || !documentsPayload.every(isDocumentItem)) {
        throw new Error("Phản hồi danh sách quiz không hợp lệ.");
      }
      setDocuments(documentsPayload);
      setCourseMaterials(courseData?.materials ?? []);
      setCourses(courseData?.courses ?? []);
      setQuizzes(library);
      setSelectedDocumentId((current) => {
        const available = documentsPayload.filter((document) => document.status === "ready" &&
          (documentId || !courseId || courseData?.materials.some((item) =>
            item.id === document.id && item.course_id === courseId)));
        if (documentId) {
          return available.some((document) => document.id === documentId) ? documentId : "";
        }
        return available.some((document) => document.id === current) ? current : available[0]?.id ?? "";
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải danh sách quiz.");
    } finally {
      setIsLoadingLibrary(false);
    }
  }, [courseId, documentId]);

  useEffect(() => {
    if (user) {
      void loadLibrary();
    }
  }, [loadLibrary, user]);

  const startPlayer = useCallback((next: QuizDetail, saveProgress = true) => {
    const owner = saveProgress ? accountId : undefined;
    const saved = owner ? readQuizDraft(owner, next.id) : null;
    const byId = new Map(next.questions.map((question) => [question.id, question]));
    const ordered = saved?.questionIds.flatMap((id) => {
      const question = byId.get(id);
      return question ? [question] : [];
    });
    const canResume = saved && ordered && ordered.length === next.questions.length &&
      saved.questionIds.length === next.questions.length;
    const questions = canResume ? ordered : shuffleQuestions(next.questions);
    const nextProgress: QuizProgress = canResume ? {
      currentIndex: saved.currentIndex,
      flaggedQuestions: saved.flaggedQuestions,
      answers: Object.fromEntries(Object.entries(saved.answers)
        .filter(([id, choice]) => choice < (byId.get(id)?.options.length ?? 0))),
    } : emptyProgress;
    const id = canResume ? saved.id
      : owner ? createQuizDraft(owner, next.id, questions.map((question) => question.id), nextProgress) : null;

    setQuiz({ ...next, questions });
    setProgress(nextProgress);
    setDraftId(id);
    setAttempt(null);
    setError(null);
    setView("play");
    if (id) setQuizLocation("play", next.id);
  }, [accountId]);

  function changeProgress(update: (current: QuizProgress) => QuizProgress) {
    if (isSubmitting) return;
    const saved = accountId && quiz && draftId
      ? updateQuizDraft(accountId, quiz.id, draftId, update) : undefined;
    setProgress(saved ?? update(progress));
  }

  function goToQuestion(index: number) {
    changeProgress((current) => ({ ...current, currentIndex: index }));
  }

  const openQuiz = useCallback(async (quizId: string, openMode: QuizOpenMode = "play", signal?: AbortSignal) => {
    const token = getStoredAccessToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    setIsOpeningQuiz(true);
    setError(null);
    try {
      const url = `${quizApiUrl}/${encodeURIComponent(quizId)}`;
      const options = { headers: { Authorization: `Bearer ${token}` }, signal };
      const [response, latestResponse] = await Promise.all([
        fetch(url, options),
        openMode !== "play" ? fetch(`${url}/latest-attempt`, options) : null,
      ]);
      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(getApiError(payload, response.status));
      }
      if (!isQuizDetail(payload)) {
        throw new Error("Phản hồi quiz không hợp lệ.");
      }
      if (latestResponse) {
        const latest = await readPayload(latestResponse);
        if (!latestResponse.ok) throw new Error(getApiError(latest, latestResponse.status));
        if (!isQuizAttempt(latest)) throw new Error("Phản hồi kết quả quiz không hợp lệ.");
        if (signal?.aborted) return;
        const review = openMode === "review" ? reviewQuiz(payload, latest) : null;
        if (review?.questions.length) {
          setOriginal({ quiz: payload, attempt: latest });
          startPlayer(review, false);
        } else {
          setOriginal(null);
          setQuiz(payload);
          setAttempt(latest);
          setView("result");
        }
      } else if (!signal?.aborted) {
        setOriginal(null);
        setFocusedQuizId(isFocusedPractice ? payload.id : null);
        startPlayer(payload);
      }
    } catch (openError) {
      if (!signal?.aborted) setError(openError instanceof Error ? openError.message : "Không thể mở quiz này.");
    } finally {
      if (!signal?.aborted) setIsOpeningQuiz(false);
    }
  }, [router, startPlayer, isFocusedPractice]);

  useEffect(() => {
    if (!user || !initialQuizId || !initialMode) return;
    const controller = new AbortController();
    void openQuiz(initialQuizId, initialMode, controller.signal);
    return () => controller.abort();
  }, [initialQuizId, initialMode, openQuiz, user]);

  async function removeQuiz(item: QuizSummary) {
    const token = getStoredAccessToken();
    if (!token || deletingQuizId || !window.confirm(
      `Xóa bộ đề "${item.title}" cùng toàn bộ kết quả đã lưu của đề này? Tài liệu nguồn vẫn được giữ.`,
    )) return;

    setDeletingQuizId(item.id);
    setError(null);
    try {
      const response = await fetch(`${quizApiUrl}/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok && response.status !== 404) {
        throw new Error(getApiError(await readPayload(response), response.status));
      }
      if (accountId) clearQuizDraft(accountId, item.id);
      setQuizzes((items) => items.filter(({ id }) => id !== item.id));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể xóa bộ đề.");
    } finally {
      setDeletingQuizId(null);
    }
  }

  async function createQuizCourse(forQuizId: string) {
    const name = newCourseName.trim();
    if (!name || isCreatingCourse) return;
    if (filterOptions.has(courseFilterKey(name))) {
      setError("Môn học đã tồn tại.");
      return;
    }
    setIsCreatingCourse(true);
    setError(null);
    try {
      const course = await studyRequest<CourseList["courses"][number]>("/", {
        method: "POST", body: { name },
      });
      setCourses((items) => [...items, course]);
      setCourseEdit((edit) => edit?.quizId === forQuizId ? { ...edit, courseId: course.id } : edit);
      setNewCourseName("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể tạo môn học.");
    } finally {
      setIsCreatingCourse(false);
    }
  }

  async function saveQuizCourse() {
    const token = getStoredAccessToken();
    if (!token || !courseEdit || isSavingCourse || isCreatingCourse) return;
    setIsSavingCourse(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/quizzes/${courseEdit.quizId}/course`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: courseEdit.courseId || null }),
      });
      if (!response.ok) throw new Error(getApiError(await readPayload(response), response.status));
      setQuizzes((items) => items.map((item) => item.id === courseEdit.quizId ? {
        ...item,
        course_id: courseEdit.courseId || null,
        course_name: courses.find(({ id }) => id === courseEdit.courseId)?.name ?? null,
      } : item));
      setCourseEdit(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể gắn đề vào môn.");
    } finally {
      setIsSavingCourse(false);
    }
  }

  async function generateQuiz(target?: PracticeTarget) {
    const token = getStoredAccessToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    const documentId = target?.document_id ?? chosenSource?.id;
    if (!documentId) {
      setError("Chọn tài liệu sẵn sàng để tạo quiz.");
      return;
    }

    if (!target && account && !sourceCourse && !quizCourseId) {
      setError("Hãy chọn hoặc tạo môn trước khi tạo đề.");
      return;
    }
    setIsGenerating(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/quizzes/generate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(target || !/\.pdf$/i.test(readyDocuments.find(({ id }) => id === documentId)?.title ?? "")
            ? { document_id: documentId } : { document_ids: [documentId, ...extraSources] }),
          num_questions: target ? 3 : Number(numQuestions),
          ...(!target && !sourceCourse && quizCourseId && { course_id: quizCourseId }),
          ...(target && { focus: { page_number: target.page_number, chunk_index: target.chunk_index } }),
        }),
      });
      const payload = await readPayload(response);
      if (!response.ok) {
        if (response.status === 502 && isRecord(payload) && typeof payload.detail === "string" &&
          /wrong number|tất cả tài liệu/.test(payload.detail)) {
          throw new Error("AI chưa tạo đủ số câu hoặc chưa dùng đủ nguồn. Thử giảm số câu hoặc chọn tài liệu có thêm nội dung.");
        }
        throw new Error(getApiError(payload, response.status));
      }
      if (!isQuizDetail(payload)) {
        throw new Error("Phản hồi quiz không hợp lệ.");
      }
      setOriginal(null);
      setFocusedQuizId(target ? payload.id : null);
      setIsGeneratorOpen(false);
      startPlayer(payload);
      void loadLibrary();
    } catch (generateError) {
      setError(
        generateError instanceof Error
          ? generateError.message
          : "Không thể tạo quiz. Hãy thử lại.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function importQuiz(phase: "preview" | "save", sourceId = chosenSource?.id) {
    const token = getStoredAccessToken();
    if (!token || !sourceId) return;
    if (phase === "save" && account && !quizCourseId) {
      setError("Hãy chọn hoặc tạo môn trước khi lưu đề.");
      return;
    }
    setIsGenerating(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/quizzes/import${phase === "preview" ? "/preview" : ""}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          document_id: sourceId,
          ...(phase === "save" && { questions: draft, course_id: quizCourseId || null }),
        }),
      });
      const payload = await readPayload(response);
      if (!response.ok) throw new Error(getApiError(payload, response.status));
      if (phase === "preview" && isRecord(payload) && Array.isArray(payload.questions)) {
        setDraft(payload.questions as DraftQuestion[]);
        setImportStats(payload.questions.length === 0
          ? "Không tìm thấy câu nào có đủ nội dung và lựa chọn A/B/C/D. Với PDF bài giảng, hãy chọn AI tạo đề."
          : `Có thể nhập ${payload.questions.length} câu · Bỏ qua ${payload.skipped} mục thiếu nội dung hoặc lựa chọn.`);
      } else if (phase === "save" && isQuizDetail(payload)) {
        setOriginal(null);
        setFocusedQuizId(null);
        setIsGeneratorOpen(false);
        startPlayer(payload);
        void loadLibrary();
      } else {
        throw new Error("Phản hồi nhập đề không hợp lệ.");
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể nhập đề.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function uploadQuizMaterial(file: File) {
    setError(null);
    if (!(mode === "import" ? /\.pdf$/i : /\.(pdf|docx|txt)$/i).test(file.name) || file.size === 0 || file.size > 20 * 1024 * 1024) {
      setError("Chọn tệp có nội dung, dung lượng tối đa 20 MB.");
      return;
    }
    const token = getStoredAccessToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    const destination = quizCourseId || (mode === "ai" ? sourceCourse : null);
    if (account && !destination) {
      setError("Hãy chọn hoặc tạo môn trước khi tải tệp.");
      return;
    }
    setIsGenerating(true);
    setDraft(null);
    setExtraSources([]);
    try {
      const body = new FormData();
      body.append("file", file);
      const query = destination ? `?${new URLSearchParams({ course_id: destination })}` : "";
      const response = await fetch(`${API_BASE_URL}/api/v1/materials/upload${query}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(getApiError(payload, response.status));
      }
      if (!isDocumentItem(payload) || payload.status !== "ready") {
        throw new Error("Tài liệu chưa sẵn sàng.");
      }
      setDocuments((items) => [...items.filter(({ id }) => id !== payload.id), payload]);
      setCourseMaterials((items) => [...items.filter(({ id }) => id !== payload.id), {
        id: payload.id, title: payload.title, status: payload.status, course_id: destination || null,
      }]);
      setUploadedExamId(payload.id);
      setSelectedDocumentId(payload.id);
      if (mode === "import") await importQuiz("preview", payload.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể tải tài liệu lên.");
    } finally {
      setIsGenerating(false);
    }
  }

  function updateDraft(index: number, change: Partial<DraftQuestion>) {
    setDraft((current) => current?.map((item, pos) => pos === index ? { ...item, ...change } : item) ?? null);
  }

  function retryIncorrect() {
    if (!quiz || !attempt) return;
    const review = reviewQuiz(quiz, attempt);
    if (!review.questions.length) return;
    if (!original) setOriginal({ quiz, attempt });
    startPlayer(review, false);
  }

  async function submitQuiz() {
    const token = getStoredAccessToken();
    if (!token || !quiz || isSubmitting) {
      if (!token) {
        router.replace("/login");
      }
      return;
    }
    if (original) {
      const originalResults = new Map(original.attempt.results.map((item) => [item.question_id, item]));
      const results = quiz.questions.flatMap(({ id }) => {
        const item = originalResults.get(id);
        if (!item) return [];
        const selected_index = answers[id] ?? null;
        return [{ ...item, selected_index, is_correct: selected_index === item.correct_answer }];
      });
      const score = results.filter((item) => item.is_correct).length;
      if (results.length && score === results.length) completeReview(original.attempt.attempt_id);
      setAttempt({ results, total: results.length, score });
      setView("result");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/quizzes/${quiz.id}/submit`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(draftId && { submission_id: draftId }),
          answers: quiz.questions.map((question) => ({
            question_id: question.id,
            selected_index: answers[question.id] ?? null,
          })),
        }),
      });
      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(getApiError(payload, response.status));
      }
      if (!isQuizAttempt(payload)) {
        throw new Error("Phản hồi kết quả quiz không hợp lệ.");
      }
      const positions = new Map(quiz.questions.map(({ id }, index) => [id, index]));
      const results = [...payload.results].sort((left, right) =>
        (positions.get(left.question_id) ?? 0) - (positions.get(right.question_id) ?? 0),
      );
      if (accountId && draftId) {
        clearQuizDraft(accountId, quiz.id, draftId);
        setDraftId(null);
        setQuizLocation("result", quiz.id);
      }
      setAttempt({ ...payload, results });
      setView("result");
      void loadLibrary();
    } catch (submitError) {
      setError(submitError instanceof TypeError
        ? "Không thể kết nối. Hãy thử nộp lại khi có mạng."
        : submitError instanceof Error ? submitError.message : "Không thể nộp quiz. Hãy thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function retryQuiz() {
    const fullQuiz = original?.quiz ?? quiz;
    if (!fullQuiz) return;
    setOriginal(null);
    startPlayer(fullQuiz);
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
      <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Quiz
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Chọn bộ đề đã lưu để làm bài hoặc ôn lại các câu sai.
          </p>
          {!account && view !== "result" && (
            <p className="mt-2 text-sm text-slate-600">Đăng nhập để tiếp tục bài làm nếu bạn rời trang.</p>
          )}
        </div>
        {view === "library" && !practice && (
          <div className="flex flex-wrap gap-2"><button
            type="button"
            onClick={() => {
              setError(null);
              setMode("ai");
              setQuizCourseId(courseId ?? "");
              setNewCourseName("");
              setIsGeneratorOpen(true);
            }}
            disabled={isLoadingLibrary}
            className="inline-flex w-fit items-center gap-2 rounded-md bg-brand px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true">✦</span>
            Tạo bộ đề
          </button>
          <button type="button" className={secondaryButton} disabled={isLoadingLibrary} onClick={() => {
            setMode("import"); setQuizCourseId(courseId ?? ""); setNewCourseName("");
            setDraft(null); setError(null); setIsGeneratorOpen(true);
          }}>Nhập đề có sẵn</button></div>
        )}
      </section>

      {error && (
        <p role="alert" className="mb-5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {view === "library" && practice && isLoadingLibrary && <p role="status">Đang tải phần cần luyện…</p>}

      {view === "library" && practice && !isLoadingLibrary && (
        <section className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 p-5">
          <h2 className="text-lg font-semibold text-ink">Luyện phần này</h2>
          {focusDocument ? (
            <>
              <p className="mt-1 text-sm text-slate-700">
                {focusDocument.title} · {practice.page_number != null
                  ? `Trang ${practice.page_number}` : `Đoạn ${(practice.chunk_index ?? 0) + 1}`}
              </p>
              <button type="button" onClick={() => void generateQuiz(practice)} disabled={isGenerating}
                className="mt-3 rounded-md bg-brand px-4 py-2 font-semibold text-white disabled:opacity-50">
                {isGenerating ? "Đang tạo bài luyện…" : "Tạo 3 câu luyện tập"}
              </button>
            </>
          ) : <p className="mt-2 text-slate-600">Nguồn này hiện không thể dùng để luyện tập.</p>}
        </section>
      )}

      {view === "library" && !practice && (
        <section aria-label="Bộ đề đã lưu">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            {!courseId && quizzes.length > 0 && (
              <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                Lọc theo môn
                <select className={inputClass} value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}>
                  <option value="all">Tất cả môn</option>
                  {[...filterOptions].map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </label>
            )}
            <button type="button" onClick={() => { setError(null); void loadLibrary(); }}
              disabled={isLoadingLibrary || deletingQuizId !== null}
              className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-brand transition hover:bg-indigo-50 disabled:opacity-50">
              Làm mới
            </button>
          </div>
          {isLoadingLibrary ? (
            <div className="rounded-lg border border-line bg-white px-6 py-12 text-center text-sm text-slate-500">
              Đang tải danh sách quiz…
            </div>
          ) : visibleQuizzes.length === 0 ? (
            <div className="rounded-lg border border-line bg-white px-6 py-14 text-center shadow-sm">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-lg bg-indigo-50 text-2xl text-brand">
                ✦
              </span>
              <h2 className="mt-5 font-semibold text-ink">Chưa có bộ đề</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Chọn tài liệu sẵn sàng để tạo quiz và làm bài.
              </p>
            </div>
          ) : (
            <div className="space-y-7">
              {groupQuizLibrary(visibleQuizzes, courseKeys).map(([id, course]) => (
                <section key={id} className="space-y-3">
                  <h2 className="break-words text-lg font-bold text-ink">{course.name}</h2>
                  {Array.from(course.groups.entries(), ([groupId, group]) => {
                    const key = JSON.stringify([id, groupId]);
                    return (
                    <details key={groupId} open={expandedGroups.includes(key)} className="rounded-lg border border-line bg-white p-4">
                      <summary className="cursor-pointer break-words text-sm font-semibold text-brand"
                        onClick={(event) => { event.preventDefault(); toggleGroup(key); }}>
                        {group.name} · {group.quizzes.length} bài
                      </summary>
                      <ul className="mt-3 divide-y divide-line">
              {group.quizzes.map((item) => (
                <li key={item.id}>
                  <article className="flex flex-col px-2 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-indigo-50 text-lg text-brand">
                        ✳
                      </span>
                      {item.latest_score !== null && (
                        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                          Gần nhất · {item.latest_score}/{item.total_questions}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-4 line-clamp-2 text-sm font-semibold text-ink">{item.title}</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {item.total_questions} câu hỏi ·{" "}
                      {new Date(item.created_at).toLocaleDateString("vi-VN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void openQuiz(item.id)}
                      disabled={isOpeningQuiz || deletingQuizId !== null}
                      className="inline-flex w-fit items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand transition hover:bg-indigo-50 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:opacity-50"
                    >
                      {isOpeningQuiz ? "Đang mở…" : accountId && readQuizDraft(accountId, item.id)
                        ? "Tiếp tục làm bài" : item.latest_score === null ? "Làm bài" : "Làm lại bộ đề"}
                      <span aria-hidden="true">→</span>
                    </button>
                    {missedQuestions(item) > 0 && <button type="button" className={secondaryButton}
                      disabled={isOpeningQuiz || deletingQuizId !== null} onClick={() => void openQuiz(item.id, "review")}>
                      Ôn {missedQuestions(item)} câu sai
                    </button>}
                    <button type="button" className={secondaryButton}
                      disabled={isSavingCourse || isCreatingCourse || deletingQuizId !== null}
                      onClick={() => {
                        setNewCourseName("");
                        setCourseEdit({ quizId: item.id, courseId: item.course_id ?? "" });
                      }}>
                      {item.course_id ? "Đổi môn" : "Gắn vào môn"}
                    </button>
                    <button type="button" className="rounded-md px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      disabled={isOpeningQuiz || deletingQuizId !== null} onClick={() => void removeQuiz(item)}>
                      {deletingQuizId === item.id ? "Đang xóa…" : "Xóa bộ đề"}
                    </button>
                    </div>
                    {courseEdit?.quizId === item.id && (
                      <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => {
                        event.preventDefault();
                        void saveQuizCourse();
                      }}>
                        <label className="grid gap-1 text-sm font-semibold">
                          Môn của bộ đề
                          <select className={inputClass} value={courseEdit.courseId} disabled={isSavingCourse || isCreatingCourse}
                            onChange={(event) => setCourseEdit({ quizId: item.id, courseId: event.target.value })}>
                            <option value="">Chưa gắn môn</option>
                            {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
                          </select>
                        </label>
                        <button type="submit" className={buttonClass} disabled={isSavingCourse || isCreatingCourse}>Lưu môn</button>
                        <button type="button" className={secondaryButton} disabled={isSavingCourse || isCreatingCourse}
                          onClick={() => setCourseEdit(null)}>Hủy</button>
                        <div className="flex w-full flex-wrap items-center gap-2">
                          <input className={inputClass} aria-label="Tên môn mới" placeholder="Tên môn mới"
                            maxLength={100} value={newCourseName} disabled={isSavingCourse || isCreatingCourse}
                            onChange={(event) => setNewCourseName(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                if (!isSavingCourse) void createQuizCourse(item.id);
                              }
                            }} />
                          <button type="button" className={secondaryButton}
                            disabled={!newCourseName.trim() || isSavingCourse || isCreatingCourse}
                            onClick={() => void createQuizCourse(item.id)}>
                            {isCreatingCourse ? "Đang tạo môn…" : "Tạo môn mới"}
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                </li>
              ))}
                      </ul>
                    </details>
                    );
                  })}
                </section>
              ))}
            </div>
          )}
        </section>
      )}

      {view === "play" && quiz && currentQuestion && (
        <section className="mx-auto max-w-3xl overflow-hidden rounded-lg border border-line bg-white shadow-sm">
          <header className="border-b border-slate-100 px-5 py-5 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">{original ? "Ôn lại câu sai" : "Đang làm bài"}</p>
                <h2 className="mt-1 text-lg font-semibold text-ink">{quiz.title}</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {currentIndex + 1}/{quiz.total_questions}
              </span>
            </div>
            <div
              className="mt-5 h-2 overflow-hidden rounded-full bg-indigo-100"
              role="progressbar"
              aria-label="Tiến độ làm quiz"
              aria-valuemin={0}
              aria-valuemax={quiz.total_questions}
              aria-valuenow={currentIndex + 1}
            >
              <div
                className="h-full rounded-full bg-brand transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / quiz.total_questions) * 100}%` }}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Chọn câu hỏi">
              {quiz.questions.map((question, index) => {
                const isAnswered = answers[question.id] !== undefined;
                const isFlagged = flaggedQuestions.includes(question.id);
                return (
                  <button
                    key={question.id}
                    type="button"
                    onClick={() => goToQuestion(index)}
                    disabled={isSubmitting}
                    aria-label={`Đến câu ${index + 1}`}
                    aria-description={`${isAnswered ? "Đã trả lời" : "Chưa trả lời"}${isFlagged ? ", đã gắn cờ" : ""}`}
                    aria-current={index === currentIndex ? "step" : undefined}
                    className={`relative grid h-9 w-9 place-items-center rounded-md border text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      isAnswered ? "bg-green-100 text-green-900 hover:bg-green-200" : "bg-white text-slate-600 hover:bg-slate-50"
                    } ${index === currentIndex ? "border-brand ring-1 ring-brand" : "border-slate-300"}`}
                  >
                    {index + 1}
                    {isFlagged && (
                      <svg aria-hidden="true" className="absolute -top-1 -right-1 size-4 rounded bg-amber-50 p-0.5 text-amber-800" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M3 1.5a.75.75 0 0 1 1.5 0V2H13l-2 3 2 3H4.5v6.5a.75.75 0 0 1-1.5 0z" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border border-slate-300 bg-white" aria-hidden="true" /> Chưa trả lời</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border border-green-300 bg-green-100" aria-hidden="true" /> Đã trả lời</span>
            </div>
          </header>

          <div className="px-5 py-7 sm:px-8 sm:py-9">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Câu {currentIndex + 1}
              </p>
              <button
                type="button"
                aria-label="Gắn cờ câu này"
                aria-pressed={isCurrentQuestionFlagged}
                disabled={isSubmitting}
                onClick={() => changeProgress((current) => ({
                  ...current,
                  flaggedQuestions: current.flaggedQuestions.includes(currentQuestion.id)
                    ? current.flaggedQuestions.filter((id) => id !== currentQuestion.id)
                    : [...current.flaggedQuestions, currentQuestion.id],
                }))}
                className={`rounded-md border px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  isCurrentQuestionFlagged
                    ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {isCurrentQuestionFlagged ? "Bỏ cờ" : "Gắn cờ"}
              </button>
            </div>
            <h3 className="mt-3 text-xl font-semibold leading-8 text-ink sm:text-2xl">
              {currentQuestion.question_text}
            </h3>
            <fieldset className="mt-7 space-y-3">
              <legend className="sr-only">Chọn một đáp án</legend>
              {currentQuestion.options.map((option, index) => {
                const isSelected = answers[currentQuestion.id] === index;
                return (
                  <label
                    key={`${currentQuestion.id}-${index}`}
                    className={`flex cursor-pointer items-start gap-4 rounded-md border p-4 transition focus-within:ring-4 focus-within:ring-indigo-100 ${
                      isSelected
                        ? "border-indigo-300 bg-indigo-50 shadow-sm"
                        : "border-line bg-white hover:border-indigo-200 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQuestion.id}`}
                      value={index}
                      checked={isSelected}
                      disabled={isSubmitting}
                      onChange={() => changeProgress((current) => ({
                        ...current, answers: { ...current.answers, [currentQuestion.id]: index },
                      }))}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-semibold ${
                        isSelected ? "bg-brand text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {"ABCD"[index]}
                    </span>
                    <span className="min-w-0 break-words pt-1 text-sm leading-6 text-slate-700">{option}</span>
                  </label>
                );
              })}
            </fieldset>
          </div>

          <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-8">
            <button
              type="button"
              onClick={() => goToQuestion(currentIndex - 1)}
              disabled={currentIndex === 0 || isSubmitting}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← Câu trước
            </button>
            {currentIndex < quiz.total_questions - 1 ? (
              <button
                type="button"
                onClick={() => goToQuestion(currentIndex + 1)}
                disabled={isSubmitting}
                className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              >
                Câu tiếp →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submitQuiz()}
                disabled={isSubmitting}
                className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:opacity-50"
              >
                {isSubmitting ? "Đang nộp…" : "Nộp bài"}
              </button>
            )}
          </footer>
        </section>
      )}

      {view === "result" && quiz && attempt && (
        <div className={openSource ? "grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}>
        <section className="mx-auto w-full min-w-0 max-w-3xl">
          <div className="rounded-lg border border-indigo-100 border-t-4 border-t-accent bg-white p-6 text-center shadow-sm sm:p-9">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-lg bg-white text-2xl text-brand shadow-sm">
              {attempt.score === attempt.total ? "✦" : "✓"}
            </span>
            <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-brand">Kết quả</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
              {attempt.score} <span className="text-slate-400">/ {attempt.total}</span>
            </h2>
            <p className="mt-2 text-sm text-slate-500">{original && "Lượt ôn câu sai · Kết quả gốc đã được giữ. "}
              {attempt.score === attempt.total
                ? "Bạn đã trả lời đúng tất cả các câu."
                : "Xem các câu cần ôn lại, lời giải và nguồn bên dưới."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {attempt.results.some((item) => !item.is_correct) && (
                <button type="button" className={buttonClass} onClick={retryIncorrect}>{original
                  ? `Ôn tiếp ${attempt.total - attempt.score} câu`
                  : "Làm lại câu sai"}</button>
              )}
              {original && <button type="button" className={secondaryButton} onClick={() => {
                setQuiz(original.quiz); setAttempt(original.attempt); setOriginal(null);
              }}>Về kết quả gốc</button>}
              <button
                type="button"
                onClick={retryQuiz}
                className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              >
                {accountId && readQuizDraft(accountId, quiz.id) ? "Tiếp tục làm bài" : "Làm lại bộ đề"}
              </button>
              <Link href={quizLibraryHref(courseId)} className={secondaryButton} onClick={() => {
                setView("library");
                setOriginal(null);
              }}>Về kho đề</Link>
              {initialMode === "result" && (
                <Link href="/dashboard/analytics" className={secondaryButton}>Về tiến độ</Link>
              )}
              {practice?.course_id && focusedQuizId === quiz.id && (
                <Link href={courseHref(practice.course_id, "plan", practice)}
                  className="rounded-md border border-indigo-200 px-5 py-2.5 text-sm font-semibold text-brand">
                  Về kế hoạch ôn
                </Link>
              )}
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {attempt.results.map((result, index) => (
              <article
                key={result.question_id}
                className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                      result.is_correct
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {result.is_correct ? "✓" : "×"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Câu {index + 1} · {result.is_correct ? "Đúng" : "Cần xem lại"}
                    </p>
                    <h3 className="mt-1 font-semibold leading-6 text-ink">{result.question_text}</h3>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {result.options.map((option, optionIndex) => {
                    const isCorrect = optionIndex === result.correct_answer;
                    const isSelected = optionIndex === result.selected_index;
                    return (
                      <p
                        key={`${result.question_id}-${optionIndex}`}
                        className={`rounded-lg border px-3 py-2 text-sm ${
                          isCorrect
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : isSelected
                              ? "border-rose-200 bg-rose-50 text-rose-800"
                              : "border-slate-100 bg-slate-50 text-slate-600"
                        }`}
                      >
                        <span className="mr-2 font-semibold">{"ABCD"[optionIndex]}.</span>
                        {option}
                        {isCorrect && <span className="sr-only">Đáp án đúng</span>}
                        {isSelected && !isCorrect && <span className="sr-only">Bạn đã chọn sai</span>}
                      </p>
                    );
                  })}
                </div>
                <div className="mt-4 rounded-md bg-indigo-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                    Lời giải
                  </p>
                  {result.source_document_id && (result.source_page_number !== null || result.source_chunk_index !== null) && (
                    <button type="button" className="my-2 block text-sm font-bold text-brand underline underline-offset-4"
                      aria-controls={openSource ? "quiz-source-panel" : undefined}
                      aria-expanded={openSource?.questionId === result.question_id}
                      onClick={() => {
                        if (!result.source_document_id) return;
                        setSelectedSource({ attempt, source: {
                          questionId: result.question_id, documentId: result.source_document_id,
                          title: result.source_document_title, page: result.source_page_number,
                          chunk: result.source_chunk_index,
                        } });
                      }}>
                      {sourceLabel({ page_number: result.source_page_number, chunk_index: result.source_chunk_index })}
                    </button>
                  )}
                  {!result.source_document_id && result.source_page_number !== null && (
                    <strong className="my-2 block text-sm">Trang {result.source_page_number}</strong>
                  )}
                  <p className="mt-1 text-sm leading-6 text-slate-700">{result.explanation}</p>
                </div>
                {result.selected_index === null && (
                  <p className="mt-2 text-xs font-medium text-rose-600">Chưa trả lời</p>
                )}
              </article>
            ))}
          </div>
        </section>
        {openSource && <QuizSourcePanel key={openSource.questionId} source={openSource} onClose={() => setSelectedSource(null)} />}
        </div>
      )}

      {isGeneratorOpen && view === "library" && !isLoadingLibrary && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/30 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isGenerating && !isCreatingCourse) {
              setIsGeneratorOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="quiz-generator-title"
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="quiz-generator-title" className="mt-1 text-xl font-bold text-ink">
                  {mode === "import" ? "Nhập đề có sẵn" : "Tạo quiz"}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {mode === "import" ? "Xem trước và duyệt đáp án của đề trong PDF." : "Chọn tài liệu sẵn sàng và số câu hỏi cần luyện."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsGeneratorOpen(false)}
                disabled={isGenerating || isCreatingCourse}
                aria-label="Đóng trình tạo quiz"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Cách tạo đề">
              {(["ai", "import"] as const).map((choice) => (
                <button key={choice} type="button" disabled={isGenerating} aria-pressed={mode === choice}
                  className={mode === choice ? buttonClass : secondaryButton}
                  onClick={() => { setMode(choice); setDraft(null); setError(null); }}>
                  {choice === "ai" ? "AI tạo đề" : "Nhập đề có sẵn"}
                </button>
              ))}
            </div>
            <form onSubmit={(event) => {
              event.preventDefault();
              if (isGenerating || needsCourse || !chosenSource) return;
              if (mode === "ai") void generateQuiz();
              else void importQuiz(draft === null ? "preview" : "save");
            }} className="mt-6 space-y-5">
              {error && <p className="text-sm text-rose-800" role="alert">{error}</p>}
              {account && (mode === "import" || !sourceCourse) && (
                courses.length > 0 ? (
                  <label className="grid gap-2 text-sm font-semibold text-ink">
                    Môn học
                    <select className={inputClass} value={quizCourseId} disabled={isGenerating} required
                      onChange={(event) => setQuizCourseId(event.target.value)}>
                      <option value="">Chọn môn</option>
                      {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
                    </select>
                  </label>
                ) : (
                  <div className="rounded-md border border-line bg-indigo-50 p-4">
                    <p className="text-sm text-ink">Hãy tạo môn trước khi thêm đề.</p>
                    <Link className={`mt-2 ${secondaryButton}`} href="/dashboard/courses?new=1">Đến Môn học</Link>
                  </div>
                )
              )}
              <label className="grid gap-2 text-sm font-semibold text-ink">
                  {mode === "import" ? "Tải PDF đề có sẵn" : "Tải tài liệu từ máy"}
                  <input type="file" accept={mode === "import" ? ".pdf" : ".pdf,.docx,.txt"} disabled={isGenerating || needsCourse}
                    className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:font-semibold file:text-brand"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      if (file) void uploadQuizMaterial(file);
                    }} />
              </label>
              <div>
                <label htmlFor="quiz-document" className="mb-2 block text-sm font-semibold text-ink">
                  Tài liệu nguồn
                </label>
                <select
                  id="quiz-document"
                  value={chosenSource?.id ?? ""}
                  onChange={(event) => { setSelectedDocumentId(event.target.value); setExtraSources([]); setDraft(null); setError(null); }}
                  disabled={isGenerating || sourceOptions.length === 0}
                  required
                  className="w-full rounded-md border border-line bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-50 disabled:bg-slate-50"
                >
                  {!chosenSource && <option value="">{sourceOptions.length ? "Chọn tài liệu" : "Không có tài liệu sẵn sàng"}</option>}
                  {sourceOptions.map((document) => (
                      <option key={document.id} value={document.id}>
                        {document.title}
                      </option>
                  ))}
                </select>
                {sourceOptions.length === 0 && (
                  <p className="mt-2 text-xs text-slate-500">
                    Tải tài liệu và đợi xử lý xong để tạo quiz.
                  </p>
                )}
              </div>

              {mode === "ai" ? <fieldset>
                <legend className="mb-2 text-sm font-semibold text-ink">Số câu hỏi</legend>
                <input type="number" className={inputClass} aria-label="Số câu hỏi" min={5} max={50} required value={numQuestions} onChange={(event) => setNumQuestions(event.target.value)} />
                <div className="mt-2 flex flex-wrap gap-2">
                  {[5, 10, 20, 30, 50].map((count) => (
                    <label
                      key={count}
                      className={`flex cursor-pointer items-center gap-3 rounded-md border p-4 transition ${
                        Number(numQuestions) === count
                          ? "border-indigo-200 bg-indigo-50"
                          : "border-line hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="quiz-question-count"
                        value={count}
                        checked={Number(numQuestions) === count}
                        onChange={() => setNumQuestions(String(count))}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span className="text-sm font-medium text-ink">{count} câu hỏi</span>
                    </label>
                  ))}
                </div>
                {additionalPdfs.length > 0 && (
                  <fieldset className="mt-4 grid gap-2">
                    <legend className="mb-2 text-sm font-semibold">Thêm tối đa hai tài liệu cùng môn</legend>
                    {additionalPdfs.map((doc) => <label key={doc.id} className="flex gap-2 text-sm">
                      <input type="checkbox" checked={extraSources.includes(doc.id)} disabled={isGenerating || extraSources.length >= 2 && !extraSources.includes(doc.id)}
                        onChange={(event) => setExtraSources((current) => event.target.checked ? [...current, doc.id] : current.filter((id) => id !== doc.id))} />
                      <span className="break-all">{doc.title}</span>
                    </label>)}
                  </fieldset>
                )}
              </fieldset> : (
                <div className="space-y-3">
                  <p className="text-sm text-slate-600">Dùng PDF có chữ, câu đánh số và bốn lựa chọn. Kiểm tra câu hỏi và đáp án trước khi lưu.</p>
                  {draft && <p role="status" className="text-sm font-semibold">{importStats}</p>}
                  {draft?.map((item, index) => <fieldset key={index} className="grid gap-2 rounded-md border border-line p-3">
                    <legend className="px-1 text-sm font-semibold">Câu {index + 1}{item.source_page_number && ` · Trang ${item.source_page_number}`}</legend>
                    <textarea required maxLength={4000} aria-label={`Nội dung câu ${index + 1}`} className={inputClass} value={item.question_text}
                      onChange={(event) => updateDraft(index, { question_text: event.target.value })} />
                    {item.options.map((option, pos) => <label key={pos} className="grid grid-cols-[auto_1fr] items-center gap-2 text-sm">
                      {"ABCD"[pos]}
                      <textarea required maxLength={4000} className={inputClass} value={option}
                        onChange={(event) => updateDraft(index, { options: item.options.map((value, i) => i === pos ? event.target.value : value) })} />
                    </label>)}
                    <label className="grid gap-1 text-sm">Trang nguồn
                      <input type="number" min={1} className={inputClass} value={item.source_page_number ?? ""}
                        onChange={(event) => updateDraft(index, { source_page_number: event.target.value === "" ? null : Number(event.target.value) })} />
                    </label>
                    <label className="grid gap-1 text-sm">Đáp án đúng
                      <select required className={inputClass} value={item.correct_answer ?? ""} onChange={(event) => updateDraft(index, {
                        correct_answer: event.target.value === "" ? null : Number(event.target.value),
                      })}>
                        <option value="">Chọn đáp án</option>
                        {Array.from("ABCD", (name, pos) => <option key={name} value={pos}>{name}</option>)}
                      </select>
                    </label>
                    <button type="button" className={secondaryButton} onClick={() => setDraft((current) => current?.filter((_, pos) => pos !== index) ?? null)}>Bỏ câu này</button>
                  </fieldset>)}
                  {draft && draft.length < 50 && <button type="button" className={secondaryButton} onClick={() => setDraft((current) => current && [...current, {
                    question_text: "", options: ["", "", "", ""], correct_answer: null, source_page_number: null,
                  }])}>Thêm câu bị thiếu</button>}
                </div>
              )}

              <p className="rounded-md bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
                Quiz dùng tài liệu bạn chọn. Đáp án sẽ hiện sau khi nộp bài.
              </p>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsGeneratorOpen(false)}
                  disabled={isGenerating || isCreatingCourse}
                  className="rounded-md border border-line px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isGenerating || needsCourse || !chosenSource || draft?.length === 0}
                  className="rounded-md bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isGenerating ? "Đang xử lý…" : mode === "ai" ? "Tạo quiz" : draft === null ? "Xem trước đề" : "Lưu đề và làm bài"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {isOpeningQuiz && (
        <div className="sr-only" role="status">
          Đang mở quiz…
        </div>
      )}
    </AppShell>
  );
}
