import { expect, test } from "@playwright/test";

import { authMeResponse, mockApi, notFoundResponse } from "./api-mocks";

test("shows scores by deck and opens the saved result without submitting a new attempt", async ({ page }) => {
  const deck = { id: "deck", title: "Đề giữa kỳ", course_id: "economics", course_name: "Kinh tế chính trị",
    latest_score: 0, total_questions: 1, created_at: "2026-11-29T10:00:00Z" };
  const question = { id: "question-1", position: 1, question_text: "Câu hỏi ôn tập", options: ["A", "B", "C", "D"] };
  await mockApi(page, (url) => {
    if (url.pathname === "/api/v1/auth/me") {
      return authMeResponse();
    }

    if (url.pathname === "/api/v1/analytics/summary") {
      return {
        status: 200,
        body: {
          total_documents: 1,
          ready_documents: 1,
          total_quizzes: 2,
          total_attempts: 2,
          average_score_percent: 33,
          overall_accuracy_percent: 33,
          documents: [],
        },
      };
    }

    if (url.pathname === "/api/v1/quizzes/") {
      return { status: 200, body: [
        deck,
        { ...deck, id: "perfect", title: "Đề đã làm đúng hết", latest_score: 1 },
        { ...deck, id: "new", title: "Đề chưa làm", latest_score: null },
        { ...deck, id: "practice", title: "Luyện trang 1", kind: "practice" },
      ] };
    }
    if (url.pathname === "/api/v1/materials/") return { status: 200, body: [] };
    if (url.pathname === "/api/v1/courses/") return { status: 200, body: { courses: [], materials: [] } };
    if (url.pathname === "/api/v1/quizzes/deck") {
      return { status: 200, body: { ...deck, questions: [question] } };
    }
    if (url.pathname === "/api/v1/quizzes/deck/latest-attempt") {
      return { status: 200, body: { score: 0, total: 1, results: [{
        ...question, question_id: question.id, selected_index: null, correct_answer: 1, is_correct: false,
        explanation: "Lời giải của đề đã nộp.", source_document_title: "Đề.pdf",
        source_page_number: 1, source_chunk_index: null,
      }] } };
    }
    expect(url.pathname).not.toMatch(/\/submit$|\/generate$/);
    return notFoundResponse();
  });

  await page.goto("/dashboard/analytics");

  await expect(page.getByRole("heading", { name: "Kết quả theo bộ đề" })).toBeVisible();
  await expect(page.getByText("0/1 đúng", { exact: true })).toBeVisible();
  await expect(page.getByText("1 câu chưa đúng", { exact: true })).toBeVisible();
  await expect(page.getByText("1/1 đúng", { exact: true })).toBeVisible();
  await expect(page.getByText("Đề chưa làm")).toHaveCount(0);
  await expect(page.getByText("Luyện trang 1")).toHaveCount(0);
  await page.getByRole("link", { name: "Xem kết quả · Đề giữa kỳ" }).click();
  await expect(page).toHaveURL(/result=deck&course=economics$/);
  await expect(page.getByText("Lời giải của đề đã nộp.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Nộp bài" })).toHaveCount(0);
  await page.getByRole("link", { name: "Về tiến độ" }).click();
  await expect(page.getByRole("heading", { name: "Kết quả theo bộ đề" })).toBeVisible();
});
