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
  attempt_id: "test-attempt",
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
    explanation: index === 1 ? "Theo câu 33 trong đề gốc." : `Explanation for question ${index + 1}.`,
    source_document_title: index === 2 ? "Notes.docx" : "Biology notes.pdf",
    source_document_id: index < 3 ? documentId : null,
    source_chunk_index: [0, 1, 2, null, null][index],
    source_page_number: [4, 4, null, null, null][index],
    citations: index === 0 ? [
      { document_title: "Biology notes.pdf", page_number: 4, chunk_index: 0, quote: "First supporting sentence." },
      { document_title: "Biology notes.pdf", page_number: 7, chunk_index: 4, quote: "Second supporting sentence." },
    ] : [],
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
    if (url.pathname === `/api/v1/materials/${documentId}/transcript`) return { status: 200, body: [
      { chunk_index: 0, content: "Introduction. ".repeat(500) },
      { chunk_index: 2, content: "Exact Word source." },
      { chunk_index: 3, content: "Following text. ".repeat(200) },
    ] };
    if (url.pathname === `/api/v1/materials/${documentId}/pdf`) return { status: 200 };
    if (url.pathname === `/api/v1/materials/${documentId}/source`) {
      expect(url.searchParams.get("page_number")).toBe("4");
      return { status: 200, body: [
        "Câu 32. Nội dung trước.\nCâu 33. Câu được dẫn.\nA. Lựa chọn thứ nhất\nB. Lựa chọn thứ hai",
        "A. Lựa chọn thứ nhất\nB. Lựa chọn thứ hai\nC. Lựa chọn thứ ba\nD. Lựa chọn thứ tư\nCâu 34. Nội dung sau.\nCâu 35. Nội dung khác.",
      ] };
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
  await page.locator("details:not([open]) > summary").first().click();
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
  await expect(page.locator("p.border-emerald-200").first()).toBeVisible();
  await expect(page.getByText("Đáp án đúng", { exact: true }).first()).toHaveClass("sr-only");
  await expect(page.getByText("Explanation for question 1.")).toBeVisible();
  const source = page.getByRole("button", { name: "Trang 4", exact: true }).first();
  await source.click();
  await expect(page.getByRole("link", { name: "Mở trang 4 trong tab mới" })).toHaveAttribute("href", /^blob:.*#page=4$/);
  await expect(page.getByText("First supporting sentence.")).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Tài liệu nguồn" }).locator("iframe")).toHaveAttribute("src", /^blob:.*#page=4$/);
  await page.getByRole("button", { name: "Đóng nguồn" }).click();
  await expect(page.getByRole("link", { name: "Mở trang 4 trong tab mới" })).toHaveCount(0);
  await page.getByRole("button", { name: "Đoạn 3", exact: true }).click();
  const wordSource = page.getByRole("complementary", { name: "Tài liệu nguồn" });
  const selected = wordSource.getByText("Exact Word source.");
  await expect(selected).toHaveAttribute("aria-current", "location");
  await expect(selected).toBeInViewport();
  expect(await selected.evaluate((element) => element.parentElement?.scrollTop ?? 0)).toBeGreaterThan(0);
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

test("flags unanswered questions while keeping scoring and review independent", async ({ page }) => {
  const selected = [0, 1, 0, null, 0];
  const attempt = {
    ...quizAttempt,
    score: 3,
    results: quizAttempt.results.map((result, index) => ({
      ...result,
      selected_index: selected[index],
      is_correct: selected[index] === result.correct_answer,
    })),
  };
  await openQuizPage(page, quizApi({ status: 200, body: attempt }));
  await page.setViewportSize({ width: 390, height: 844 });
  await startQuiz(page);

  const flag = page.getByRole("button", { name: "Gắn cờ câu này" });
  const fourth = page.getByRole("button", { name: "Đến câu 4" });
  await page.getByText("Option 1A", { exact: true }).click();
  await flag.click();
  const first = page.getByRole("button", { name: "Đến câu 1" });
  await expect(first).toHaveAccessibleDescription("Đã trả lời, đã gắn cờ");
  await expect(first).toHaveClass(/bg-green-100/);
  await page.getByRole("button", { name: "Đến câu 2" }).click();
  await page.getByText("Option 2B", { exact: true }).click();
  await page.getByRole("button", { name: "Đến câu 3" }).click();
  await page.getByText("Option 3A", { exact: true }).click();
  await fourth.click();
  await flag.click();
  await expect(fourth).toHaveAccessibleDescription("Chưa trả lời, đã gắn cờ");
  await expect(fourth.locator("svg")).toBeVisible();
  await page.getByRole("button", { name: "Đến câu 5" }).click();
  await page.getByText("Option 5A", { exact: true }).click();
  await fourth.click();
  await expect(page.getByRole("heading", { name: "Question 4?" })).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(flag).toHaveAttribute("aria-pressed", "true");
  await flag.click();
  await expect(fourth.locator("svg")).toHaveCount(0);
  await flag.click();
  await expect(fourth).toHaveAccessibleDescription("Chưa trả lời, đã gắn cờ");
  const submission = page.waitForRequest((request) => request.url().endsWith("/submit"));
  await submitFromLastQuestion(page);
  expect((await submission).postDataJSON()).toEqual({
    submission_id: expect.any(String),
    answers: questions.map(({ id }, index) => ({ question_id: id, selected_index: selected[index] })),
  });
  await expect(page.getByText("3 / 5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Làm lại câu sai" }).click();
  await expect(page.getByRole("heading", { name: "Question 2?" })).toBeVisible();
  await page.getByRole("button", { name: "Đến câu 2" }).click();
  await expect(page.getByRole("heading", { name: "Question 4?" })).toBeVisible();
  await expect(flag).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Đến câu 3" })).toHaveCount(0);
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
        { ...quizSummaries[0], latest_score: 1, latest_attempt_id: quizAttempt.attempt_id },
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
  await page.getByRole("link", { name: "Ôn lại 4 câu sai" }).click();
  await expect(page).toHaveURL(/review=.*&course=biology$/);
  await expect(page.getByRole("heading", { name: "Question 2?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đến câu 5" })).toHaveCount(0);
  await page.getByRole("button", { name: "Đến câu 4" }).click();
  await expect(page.getByRole("heading", { name: "Question 5?" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  for (const [index, question] of questions.slice(1).entries()) {
    await page.getByRole("button", { name: "Đến câu " + (index + 1) }).click();
    await page.getByText(question.options[0], { exact: true }).click();
  }
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Hôm nay" }).click();
  await expect(page.getByRole("heading", { name: "Đã ôn xong các câu sai" })).toBeVisible();
});

test("previews, reviews and saves an existing PDF exam", async ({ page }) => {
  await openQuizPage(page, async (url, method) => {
    if (url.pathname === "/api/v1/courses/") return { status: 200, body: {
      courses: [{ id: "existing-course", name: "Kinh tế chính trị", exam_date: null, daily_minutes: 30 }],
      materials: [],
    } };
    if (url.pathname.endsWith("/import/preview")) return { status: 200, body: {
      detected: 1, skipped: 0,
      questions: [{ question_text: "Câu thử?", options: ["A1", "B1", "C1", "D1"], correct_answer: null, source_page_number: 2 }],
    } };
    if (url.pathname.endsWith("/quizzes/import")) return { status: 201, body: quizDetail };
    return quizApi()(url, method);
  });
  await page.getByRole("button", { name: "Nhập đề có sẵn" }).click();
  await expect(page.getByLabel("Tên môn mới")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Môn học", exact: true }).selectOption("existing-course");
  await page.getByRole("button", { name: "Xem trước đề" }).click();
  await page.getByLabel("Đáp án đúng").selectOption("2");
  const saving = page.waitForRequest((request) => request.url().endsWith("/quizzes/import"));
  await page.getByRole("button", { name: "Lưu đề và làm bài" }).click();
  expect((await saving).postDataJSON()).toMatchObject({
    course_id: "existing-course", questions: [{ correct_answer: 2, source_page_number: 2 }],
  });
  await expect(page.getByRole("heading", { name: "Question 1?" })).toBeVisible();
});

test("moves a legacy unassigned deck without losing the scored attempt", async ({ page }) => {
  const course = { id: "political-economy", name: "Kinh tế chính trị", exam_date: null, daily_minutes: 30 };
  let assigned = false;
  let courseCreated = false;
  await mockApi(page, (url, method) => {
    if (url.pathname === "/api/v1/courses/") {
      if (method === "POST") {
        courseCreated = true;
        return { status: 201, body: course };
      }
      return { status: 200, body: { courses: courseCreated ? [course] : [], materials: [] } };
    }
    if (url.pathname.endsWith(`/${quizId}/course`) && method === "PUT") {
      assigned = true;
      return { status: 204 };
    }
    if (url.pathname === "/api/v1/quizzes/") {
      return { status: 200, body: [{
        ...quizSummaries[0], latest_score: 1,
        course_id: assigned ? course.id : null, course_name: assigned ? course.name : null,
      }] };
    }
    return quizApi()(url, method);
  });
  await page.goto("/dashboard/quiz");
  await expect(page.getByRole("heading", { name: "Chưa gắn môn" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Lọc theo môn" })
    .getByRole("option", { name: "Chưa gắn môn" })).toHaveCount(0);
  await page.locator("details:not([open]) > summary").first().click();
  await page.getByRole("button", { name: "Gắn vào môn" }).click();
  await page.getByLabel("Tên môn mới").fill(course.name);
  await page.getByRole("button", { name: "Tạo môn mới", exact: true }).click();
  await expect(page.getByLabel("Môn của bộ đề")).toHaveValue(course.id);
  const moved = page.waitForRequest((request) => request.url().endsWith(`/${quizId}/course`));
  await page.getByRole("button", { name: "Lưu môn" }).click();
  expect((await moved).postDataJSON()).toEqual({ course_id: course.id });
  await expect(page.getByRole("heading", { name: course.name })).toBeVisible();
  await page.locator("details:not([open]) > summary").first().click();
  await expect(page.getByText("Gần nhất · 1/5")).toBeVisible();
  await page.getByRole("button", { name: "Ôn 4 câu sai" }).click();
  await expect(page.getByText("Ôn lại câu sai", { exact: true })).toBeVisible();
});

test("offers one filter for matching course names and shows decks from each course ID", async ({ page }) => {
  await openQuizPage(page, (url, method) => {
    if (url.pathname === "/api/v1/courses/") {
      return { status: 200, body: { courses: [{ id: "empty-copy", name: "AI4LIFE" }], materials: [] } };
    }
    if (url.pathname === "/api/v1/quizzes/") {
      return { status: 200, body: [
        { ...quizSummaries[0], course_id: "ai4life", course_name: "AI4LIFE" },
        { ...quizSummaries[0], id: "duplicate", title: "Bộ đề AI khác",
          course_id: "another-id", course_name: "AI4LIFE" },
        { ...quizSummaries[0], id: "unassigned", title: "Đề chưa phân môn", course_id: null, course_name: null },
      ] };
    }
    return quizApi()(url, method);
  });
  const filter = page.getByLabel("Lọc theo môn");
  await expect(filter.getByRole("option", { name: "AI4LIFE", exact: true })).toHaveCount(1);
  await filter.selectOption({ label: "AI4LIFE" });
  await expect(page.getByRole("heading", { name: "AI4LIFE" })).toBeVisible();
  await expect(page.getByRole("heading", { name: quizDetail.title })).toBeVisible();
  await page.locator("details:not([open]) > summary").first().click();
  await expect(page.getByRole("heading", { name: "Bộ đề AI khác" })).toBeVisible();
  await expect(page.getByText("Đề chưa phân môn")).toHaveCount(0);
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
  await page.getByLabel("Tải PDF đề có sẵn").setInputFiles({
    name: "Đề mới.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-test"),
  });
  expect((await preview).postDataJSON()).toEqual({ document_id: "new-exam" });
  await expect(page.getByLabel("Tài liệu nguồn")).toHaveValue("new-exam");
  await expect(page.getByLabel("Nội dung câu 1")).toHaveValue("Câu mới?");
});


test("sends signed-in users without a course to the course creation page", async ({ page }) => {
  await openQuizPage(page, (url, method) => url.pathname === "/api/v1/courses/"
    ? { status: 200, body: { courses: [], materials: [] } }
    : quizApi()(url, method));
  await page.getByRole("button", { name: "Nhập đề có sẵn" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Tên môn mới")).toHaveCount(0);
  await expect(dialog.getByLabel("Tải PDF đề có sẵn")).toBeDisabled();
  await dialog.getByRole("link", { name: "Đến Môn học" }).click();
  await expect(page.getByRole("heading", { name: "Tạo môn học" })).toBeVisible();
});


test("resumes the same shuffled quiz after reload and keeps a draft until submission succeeds", async ({ page }) => {
  await openQuizPage(page, quizApi());
  await page.route("**/submit", async (route) => {
    if (route.request().method() === "POST") await route.abort("internetdisconnected");
    else await route.fallback();
  });
  await page.evaluate(() => { Math.random = () => 0; });
  await page.getByRole("button", { name: "Làm lại bộ đề" }).click();
  const question = page.getByRole("heading", { name: /^Question \d+\?$/ });
  await expect(question).toBeVisible();
  const first = await question.textContent();
  await page.getByRole("radio").nth(1).locator("..").click();
  await page.getByRole("button", { name: "Gắn cờ câu này" }).click();
  await page.getByRole("button", { name: "Đến câu 3" }).click();
  const third = await question.textContent();
  await expect(page).toHaveURL(/\?play=/);

  await page.reload();
  await expect(question).toHaveText(third ?? "");
  await expect(page.getByRole("button", { name: "Đến câu 3" })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Đến câu 1" }).click();
  await expect(question).toHaveText(first ?? "");
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await expect(page.getByRole("button", { name: "Gắn cờ câu này" })).toHaveAttribute("aria-pressed", "true");

  const firstSubmit = page.waitForRequest((request) => request.url().endsWith("/submit"));
  await submitFromLastQuestion(page);
  const submissionId = (await firstSubmit).postDataJSON().submission_id;
  expect(submissionId).toEqual(expect.any(String));
  await expect(page.getByText("Không thể kết nối. Hãy thử nộp lại khi có mạng.")).toBeVisible();
  await page.unroute("**/submit");
  const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
  await navigation.getByRole("link", { name: "Hôm nay" }).click();
  await navigation.getByRole("link", { name: "Kho đề" }).click();
  await page.getByRole("button", { name: "Tiếp tục làm bài" }).click();
  await expect(page.getByRole("button", { name: "Đến câu 5" })).toHaveAttribute("aria-current", "step");
  const retry = page.waitForRequest((request) => request.url().endsWith("/submit"));
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  expect((await retry).postDataJSON().submission_id).toEqual(submissionId);
  await expect(page.getByText("1 / 5", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\?result=/);
  await page.getByRole("link", { name: "Về kho đề" }).click();
  await expect(page.getByRole("button", { name: "Làm lại bộ đề" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tiếp tục làm bài" })).toHaveCount(0);
});

test("guests can play but do not store a draft", async ({ page }) => {
  await mockApi(page, (url, method) => {
    if (url.pathname === "/api/v1/auth/guest") {
      return { status: 201, body: { token_type: "bearer", access_token: "guest.test" } };
    }
    return quizApi()(url, method);
  }, false);
  await page.goto("/dashboard/quiz");
  await expect(page.getByText("Đăng nhập để tiếp tục bài làm nếu bạn rời trang.")).toBeVisible();
  await page.evaluate(() => { Math.random = () => 0.99; });
  await page.locator("details:not([open]) > summary").first().click();
  await startQuiz(page);
  await page.getByRole("radio").nth(1).locator("..").click();
  await page.getByRole("button", { name: "Đến câu 3" }).click();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("notewise.quiz-draft")))).toEqual([]);
  await page.reload();
  await expect(page.getByRole("button", { name: "Tiếp tục làm bài" })).toHaveCount(0);
  await page.evaluate(() => { Math.random = () => 0.99; });
  await startQuiz(page);
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
});


test("remembers only the quiz groups opened by the learner", async ({ page }) => {
  await mockApi(page, (url, method) => url.pathname === "/api/v1/quizzes/"
    ? { status: 200, body: [
      { ...quizSummaries[0], document_title: "Bài giảng.pdf" },
      { ...quizSummaries[0], id: "second", title: "Đề ôn", document_title: "Đề cương.pdf" },
    ] } : quizApi()(url, method));

  await page.goto("/dashboard/quiz");
  const first = page.locator("details").filter({ has: page.getByText("Bài giảng.pdf · 1 bài", { exact: true }) });
  const second = page.locator("details").filter({ has: page.getByText("Đề cương.pdf · 1 bài", { exact: true }) });
  await expect(first.locator("summary")).toBeVisible();
  await expect(second.locator("summary")).toBeVisible();
  await expect(first).not.toHaveAttribute("open", "");
  await expect(second).not.toHaveAttribute("open", "");
  await first.locator("summary").press("Enter");
  await expect(first).toHaveAttribute("open", "");

  const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
  await navigation.getByRole("link", { name: "Hôm nay" }).click();
  await navigation.getByRole("link", { name: "Kho đề" }).click();
  await expect(first).toHaveAttribute("open", "");
  await expect(second).not.toHaveAttribute("open", "");
  await first.locator("summary").click();
  await page.reload();
  await expect(first.locator("summary")).toBeVisible();
  await expect(first).not.toHaveAttribute("open", "");
});
