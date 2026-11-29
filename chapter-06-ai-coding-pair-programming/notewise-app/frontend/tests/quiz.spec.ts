import { expect, test } from "@playwright/test";

import {
  authMeResponse,
  mockApi,
  notFoundResponse,
  type ApiMock,
  type MockResponse,
} from "./api-mocks";

const quizId = "20000000-0000-4000-8000-000000000001";
const documentId = "30000000-0000-4000-8000-000000000001";

const questions = Array.from({ length: 5 }, (_, index) => ({
  id: `40000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  position: index + 1,
  question_text: `Question ${index + 1}?`,
  options: [`Option ${index + 1}A`, `Option ${index + 1}B`, `Option ${index + 1}C`, `Option ${index + 1}D`],
}));

const quizDetail = {
  id: quizId,
  title: "Cell Biology Review",
  total_questions: questions.length,
  questions,
};

const quizSummaries = [
  {
    id: quizId,
    title: "Cell Biology Review",
    total_questions: 5,
    created_at: "2026-10-25T10:00:00Z",
    latest_score: 3,
    course_id: "biology",
    course_name: "Sinh học",
  },
];

const documents = [
  {
    id: documentId,
    title: "Biology notes.pdf",
    file_type: "pdf",
    status: "ready",
    created_at: "2026-10-20T10:00:00Z",
    chunk_count: 4,
  },
];

const quizAttempt = {
  score: 1,
  total: 5,
  results: questions.map((question, index) => ({
    question_id: question.id,
    position: question.position,
    question_text: question.question_text,
    options: question.options,
    selected_index: [0, 1, null, null, null][index],
    correct_answer: 0,
    is_correct: index === 0,
    explanation: `Explanation for question ${index + 1}.`,
    source_document_title: "Biology notes.pdf",
    source_document_id: index === 0 ? documentId : null,
    source_chunk_index: [0, 1, 2, null, null][index],
    source_page_number: [4, null, null, null, null][index],
  })),
};

function quizApi(submitResponse: MockResponse = { status: 200, body: quizAttempt }): ApiMock {
  return (url, method) => {
    if (url.pathname === "/api/v1/auth/me") {
      return authMeResponse();
    }
    if (url.pathname === "/api/v1/materials/" && method === "GET") {
      return { status: 200, body: documents };
    }
    if (url.pathname === "/api/v1/quizzes/" && method === "GET") {
      return { status: 200, body: quizSummaries };
    }
    if (url.pathname === `/api/v1/quizzes/${quizId}` && method === "GET") {
      return { status: 200, body: quizDetail };
    }
    if (url.pathname === `/api/v1/quizzes/${quizId}/latest-attempt` && method === "GET") {
      return { status: 200, body: quizAttempt };
    }
    if (url.pathname === `/api/v1/materials/${documentId}/source`) {
      expect(url.searchParams.get("page_number")).toBe("4");
      return { status: 200, body: ["Source excerpt from page four."] };
    }
    if (url.pathname === `/api/v1/quizzes/${quizId}/submit` && method === "POST") {
      return submitResponse;
    }
    return notFoundResponse();
  };
}

async function openQuizPage(page: Parameters<typeof mockApi>[0], api: ApiMock): Promise<void> {
  await mockApi(page, api);
  await page.goto("/dashboard/quiz");
  await expect(page.getByRole("heading", { name: "Cell Biology Review" })).toBeVisible();
  await page.evaluate(() => { Math.random = () => 0.99; });
}

async function startQuiz(page: Parameters<typeof mockApi>[0]): Promise<void> {
  await page.getByRole("button", { name: "Làm lại bộ đề" }).click();
  await expect(page.getByRole("heading", { name: "Question 1?" })).toBeVisible();
}

async function submitFromLastQuestion(page: Parameters<typeof mockApi>[0]): Promise<void> {
  await page.getByRole("button", { name: "Đến câu 5" }).click();
  await page.getByRole("button", { name: "Nộp bài" }).click();
}

test("lists quizzes, navigates questions, submits and reviews the result", async ({ page }) => {
  await openQuizPage(page, quizApi());

  await expect(page.getByRole("heading", { name: "Cell Biology Review" })).toBeVisible();
  await expect(page.getByText("Gần nhất · 3/5")).toBeVisible();
  await startQuiz(page);

  await page.getByText("Option 1A", { exact: true }).click();
  await page.getByRole("button", { name: "Câu tiếp →" }).click();
  await expect(page.getByRole("heading", { name: "Question 2?" })).toBeVisible();
  await page.getByText("Option 2B", { exact: true }).click();
  await page.getByRole("button", { name: "← Câu trước" }).click();
  await expect(page.getByRole("heading", { name: "Question 1?" })).toBeVisible();
  await page.getByRole("button", { name: "Câu tiếp →" }).click();
  await expect(page.getByRole("heading", { name: "Question 2?" })).toBeVisible();

  await submitFromLastQuestion(page);

  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await expect(page.getByText("Câu 1 · Đúng")).toBeVisible();
  await expect(page.getByText("Câu 2 · Cần xem lại")).toBeVisible();
  await expect(page.getByText("Bạn đã chọn")).toHaveCount(2);
  await expect(page.getByText("Đáp án đúng").first()).toBeVisible();
  await expect(page.getByText("Explanation for question 1.")).toBeVisible();
  await expect(page.getByText("Nguồn ·").first()).toBeVisible();
  await page.getByRole("button", { name: "Xem nguồn · Trang 4" }).click();
  await expect(page.getByText("Source excerpt from page four.")).toBeVisible();
  await expect(page.getByText(/Đoạn 3/)).toBeVisible();
  await expect(page.getByText("Chưa trả lời").first()).toBeVisible();
});

test("shows the expired-session message when quiz submission returns 401", async ({ page }) => {
  await openQuizPage(
    page,
    quizApi({ status: 401, body: { detail: "Invalid or expired access token" } }),
  );
  await startQuiz(page);
  await submitFromLastQuestion(page);

  await expect(
    page.getByText("Phiên đã hết hạn. Hãy đăng nhập lại.", {
      exact: true,
    }),
  ).toBeVisible();
});

test("shows a friendly message when quiz submission returns 502", async ({ page }) => {
  await openQuizPage(
    page,
    quizApi({ status: 502, body: { detail: "The answer provider failed." } }),
  );
  await startQuiz(page);
  await submitFromLastQuestion(page);

  await expect(
    page.getByText("AI chưa tạo được quiz hợp lệ. Hãy thử lại.", {
      exact: true,
    }),
  ).toBeVisible();
});

test("disables quiz submission while the request is in flight", async ({ page }) => {
  let releaseSubmit!: () => void;
  const submitGate = new Promise<void>((resolve) => {
    releaseSubmit = resolve;
  });
  const delayedApi: ApiMock = async (url, method) => {
    if (url.pathname === `/api/v1/quizzes/${quizId}/submit` && method === "POST") {
      await submitGate;
      return { status: 200, body: quizAttempt };
    }
    return quizApi()(url, method);
  };

  await openQuizPage(page, delayedApi);
  await startQuiz(page);
  await page.getByRole("button", { name: "Đến câu 5" }).click();
  await page.getByRole("button", { name: "Nộp bài" }).click();

  const submittingButton = page.getByRole("button", { name: "Đang nộp…" });
  await expect(submittingButton).toBeDisabled();
  releaseSubmit();
  await expect(page.getByText("Kết quả")).toBeVisible();
});

test("retries only remaining incorrect answers across rounds without overwriting the full score", async ({ page }) => {
  let submits = 0;
  await openQuizPage(page, (url, method) => {
    if (url.pathname.endsWith("/submit")) submits += 1;
    return quizApi()(url, method);
  });
  await startQuiz(page);
  await submitFromLastQuestion(page);
  await page.getByRole("button", { name: "Làm lại câu sai" }).click();
  await expect(page.getByRole("heading", { name: "Question 2?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đến câu 5" })).toHaveCount(0);
  await page.getByText("Option 2A", { exact: true }).click();
  await page.getByRole("button", { name: "Đến câu 4" }).click();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText("1 / 4", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ôn tiếp 3 câu" }).click();
  await expect(page.getByRole("heading", { name: "Question 3?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đến câu 4" })).toHaveCount(0);
  for (const [index, number] of [3, 4, 5].entries()) {
    await page.getByRole("button", { name: `Đến câu ${index + 1}` }).click();
    await page.getByText(`Option ${number}A`, { exact: true }).click();
  }
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText("3 / 3", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Ôn tiếp/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Về kết quả gốc" }).click();
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await page.evaluate(() => { Math.random = () => 0; });
  await page.getByRole("button", { name: "Làm lại bộ đề" }).click();
  await expect(page.getByRole("heading", { name: "Question 2?" })).toBeVisible();
  await page.getByRole("button", { name: "Đến câu 5" }).click();
  await expect(page.getByRole("heading", { name: "Question 1?" })).toBeVisible();
  expect(submits).toBe(1);
});

test("Hôm nay opens the exact missed questions from a saved deck on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, (url, method) => {
    if (url.pathname === "/api/v1/courses/") {
      return { status: 200, body: { courses: [
        { id: "biology", name: "Sinh học", exam_date: null, daily_minutes: 15 },
      ], materials: [] } };
    }
    if (url.pathname === "/api/v1/quizzes/") {
      return { status: 200, body: [
        { ...quizSummaries[0], latest_score: 1 },
        { ...quizSummaries[0], id: "old-practice", title: "Bài luyện theo trang", kind: "practice", latest_score: 0 },
        { ...quizSummaries[0], id: "legacy-practice", title: "Bài luyện cũ", kind: "legacy", total_questions: 3, latest_score: 0 },
      ] };
    }
    expect(url.pathname).not.toMatch(/\/generate$|\/plan$|\/submit$/);
    return quizApi()(url, method);
  });

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: quizDetail.title })).toBeVisible();
  await page.evaluate(() => { Math.random = () => 0.99; });
  await expect(page.getByText("Bài luyện theo trang")).toHaveCount(0);
  await expect(page.getByText("Bài luyện cũ")).toHaveCount(0);
  await page.getByRole("link", { name: "Làm lại 4 câu" }).click();
  await expect(page).toHaveURL(/review=.*&course=biology$/);
  await expect(page.getByRole("heading", { name: "Question 2?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đến câu 5" })).toHaveCount(0);
  await page.getByRole("button", { name: "Đến câu 4" }).click();
  await expect(page.getByRole("heading", { name: "Question 5?" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("previews, reviews and saves an existing PDF exam", async ({ page }) => {
  await openQuizPage(page, async (url, method) => {
    if (url.pathname.endsWith("/import/preview")) return { status: 200, body: {
      detected: 1, skipped: 0,
      questions: [{ question_text: "Câu thử?", options: ["A1", "B1", "C1", "D1"], correct_answer: null, source_page_number: 2 }],
    } };
    if (url.pathname.endsWith("/quizzes/import")) return { status: 201, body: quizDetail };
    return quizApi()(url, method);
  });
  await page.getByRole("button", { name: "Nhập đề có sẵn" }).click();
  await page.getByRole("button", { name: "Xem trước đề" }).click();
  await page.getByLabel("Đáp án đúng").selectOption("2");
  const saving = page.waitForRequest((request) => request.url().endsWith("/quizzes/import"));
  await page.getByRole("button", { name: "Lưu đề và làm bài" }).click();
  expect((await saving).postDataJSON().questions[0]).toMatchObject({ correct_answer: 2, source_page_number: 2 });
  await expect(page.getByRole("heading", { name: "Question 1?" })).toBeVisible();
});

test("deletes a saved deck only after confirmation", async ({ page }) => {
  let deletes = 0;
  await openQuizPage(page, (url, method) => {
    if (url.pathname === `/api/v1/quizzes/${quizId}` && method === "DELETE") {
      deletes += 1;
      return { status: 204 };
    }
    return quizApi()(url, method);
  });

  const button = page.getByRole("button", { name: "Xóa bộ đề" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await button.click();
  await expect(button).toBeVisible();
  expect(deletes).toBe(0);

  page.once("dialog", (dialog) => dialog.accept());
  await button.click();
  await expect(page.getByRole("heading", { name: "Chưa có bộ đề" })).toBeVisible();
  expect(deletes).toBe(1);
});

test("uploads and previews a PDF from the import dialog within its course", async ({ page }) => {
  await mockApi(page, (url, method) => {
    if (url.pathname === "/api/v1/courses/") {
      return { status: 200, body: { courses: [], materials: [] } };
    }
    if (url.pathname === "/api/v1/materials/upload" && method === "POST") {
      expect(url.searchParams.get("course_id")).toBe("biology");
      return { status: 201, body: { ...documents[0], id: "new-exam", title: "Đề mới.pdf" } };
    }
    if (url.pathname.endsWith("/quizzes/import/preview")) {
      return { status: 200, body: { detected: 1, skipped: 0, questions: [
        { question_text: "Câu mới?", options: ["A1", "B1", "C1", "D1"], correct_answer: 2, source_page_number: 1 },
      ] } };
    }
    return quizApi()(url, method);
  });
  await page.goto("/dashboard/quiz?course=biology");
  await page.getByRole("button", { name: "Nhập đề có sẵn" }).click();
  const preview = page.waitForRequest((request) => request.url().endsWith("/quizzes/import/preview"));
  await page.getByLabel("Tải PDF từ máy").setInputFiles({
    name: "Đề mới.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-test"),
  });
  expect((await preview).postDataJSON()).toEqual({ document_id: "new-exam" });
  await expect(page.getByLabel("Tài liệu nguồn")).toHaveValue("new-exam");
  await expect(page.getByLabel("Nội dung câu 1")).toHaveValue("Câu mới?");
});
