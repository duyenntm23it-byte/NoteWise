export interface QuizProgress {
  currentIndex: number;
  answers: Record<string, number>;
  flaggedQuestions: string[];
}

interface QuizDraft extends QuizProgress {
  id: string;
  questionIds: string[];
}

function storageKey(userId: string, quizId: string) {
  return `notewise.quiz-draft.v1.${encodeURIComponent(userId)}.${encodeURIComponent(quizId)}`;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function readQuizDraft(userId: string, quizId: string): QuizDraft | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey(userId, quizId)) ?? "null");
    if (typeof data !== "object" || data === null ||
      !("id" in data) || typeof data.id !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.id) ||
      !("questionIds" in data) || !isStringList(data.questionIds) || data.questionIds.length === 0 ||
      !("currentIndex" in data) || typeof data.currentIndex !== "number" ||
      !Number.isInteger(data.currentIndex) || data.currentIndex < 0 || data.currentIndex >= data.questionIds.length ||
      !("flaggedQuestions" in data) || !isStringList(data.flaggedQuestions) ||
      !("answers" in data) || typeof data.answers !== "object" || data.answers === null ||
      Array.isArray(data.answers)) return null;
    const answers: Record<string, number> = {};
    const questionIds = new Set(data.questionIds);
    if (questionIds.size !== data.questionIds.length) return null;
    for (const [id, choice] of Object.entries(data.answers)) {
      if (questionIds.has(id) && typeof choice === "number" && Number.isInteger(choice) && choice >= 0 && choice < 4) {
        answers[id] = choice;
      }
    }
    return {
      id: data.id, questionIds: data.questionIds, currentIndex: data.currentIndex,
      flaggedQuestions: data.flaggedQuestions.filter((id) => questionIds.has(id)), answers,
    };
  } catch {
    return null;
  }
}

export function createQuizDraft(userId: string, quizId: string, questionIds: string[], progress: QuizProgress) {
  try {
    const id = crypto.randomUUID();
    localStorage.setItem(storageKey(userId, quizId), JSON.stringify({ ...progress, id, questionIds }));
    return id;
  } catch {
    return null;
  }
}

export function updateQuizDraft(
  userId: string, quizId: string, draftId: string, update: (progress: QuizProgress) => QuizProgress,
) {
  const draft = readQuizDraft(userId, quizId);
  if (draft?.id !== draftId) return;
  try {
    const progress = update(draft);
    localStorage.setItem(storageKey(userId, quizId), JSON.stringify({ ...draft, ...progress }));
    return progress;
  } catch {
    // The current quiz still works if the browser blocks storage.
  }
}

export function clearQuizDraft(userId: string, quizId: string, draftId?: string) {
  try {
    if (!draftId || readQuizDraft(userId, quizId)?.id === draftId) {
      localStorage.removeItem(storageKey(userId, quizId));
    }
  } catch {
    // The quiz and its submitted result are still available.
  }
}
