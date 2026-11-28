import { expect, test } from "@playwright/test";

import { authMeResponse, mockApi, notFoundResponse } from "./api-mocks";

test("course upload returns to that course and opens a quiz for the uploaded file", async ({ page }) => {
  const courses = [
    { id: "first", name: "Biology", exam_date: null, daily_minutes: 10 },
    { id: "sql", name: "Databases", exam_date: null, daily_minutes: 15 },
  ];
  const other = { id: "biology-file", title: "Biology.txt", status: "ready", course_id: "first",
    file_type: "txt", created_at: "2026-11-28T00:00:00Z", chunk_count: 1 };
  const lecture = { ...other, id: "sql-file", title: "SQL.txt", course_id: "sql" };
  let uploaded = false;
  await mockApi(page, (url, method) => {
    if (url.pathname === "/api/v1/auth/me") return authMeResponse();
    const materials = uploaded ? [other, lecture] : [other];
    if (url.pathname === "/api/v1/courses/") return { status: 200, body: { courses, materials } };
    if (url.pathname === "/api/v1/materials/") return { status: 200, body: materials };
    if (url.pathname === "/api/v1/quizzes/") return { status: 200, body: [] };
    if (url.pathname === "/api/v1/materials/upload" && method === "POST") {
      expect(url.searchParams.get("course_id")).toBe("sql");
      uploaded = true;
      return { status: 201, body: lecture };
    }
    return notFoundResponse();
  });
  await page.goto("/dashboard/courses?course=sql");
  await page.getByRole("link", { name: "Upload to this course" }).click();
  await page.locator("#material-upload").setInputFiles({
    name: "SQL.txt", mimeType: "text/plain", buffer: Buffer.from("Tables and joins"),
  });
  await expect(page).toHaveURL(/\/dashboard\/courses\?course=sql$/);
  await expect(page.getByRole("link", { name: "Ask about this file" })).toHaveAttribute(
    "href", "/dashboard/chat?document=sql-file&course=sql",
  );
  await page.getByRole("link", { name: "Create quiz" }).click();
  const quiz = page.getByRole("dialog", { name: "Create a quiz" });
  await expect(quiz.getByLabel("Source document")).toHaveValue("sql-file");
  await expect(quiz.getByRole("option", { name: "Biology.txt" })).toHaveCount(0);
});

test("a guest can read a source and submit a sample quiz without signing in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Thử với bài giảng mẫu" }).click();
  await page.getByText("Xem trích dẫn trang 2").click();
  await expect(page.getByRole("link", { name: "Mở trang 2 trong PDF" })).toHaveAttribute("href", /#page=2$/);
  await expect(page.getByText("Trang 1 hướng dẫn", { exact: false })).toHaveCount(0);
  await page.getByLabel("Đóng tài liệu và tự trả lời", { exact: true }).check();
  await page.getByLabel("Ngày 1, 3 và 7", { exact: true }).check();
  await page.getByLabel("Trong lượt ôn gần nhất", { exact: true }).check();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: "Kết quả 3/3" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ôn với tài liệu của bạn" })).toHaveAttribute("href", "/register");
});

test("a plan opens the exact source and launches three-question practice", async ({ page }) => {
  const course = { id: "course1", name: "Databases", exam_date: null, daily_minutes: 10 };
  const material = { id: "material1", title: "SQL.pdf", status: "ready", chunk_count: 2 };
  const topic = {
    document_id: material.id, document_title: material.title, label: "Page 2",
    page_number: 2, chunk_index: null, history: [],
  };
  await mockApi(page, (url) => {
    switch (url.pathname) {
      case "/api/v1/auth/me":
        return authMeResponse();
      case "/api/v1/courses/":
        return { status: 200, body: { courses: [course], materials: [] } };
      case "/api/v1/courses/course1/plan":
        return { status: 200, body: { topics: [topic], days: [
          { date: "2026-11-28", tasks: [{ topic, minutes: 10, reason: "Latest practice: 0/3 correct." }] },
        ] } };
      case "/api/v1/materials/material1/source":
        return { status: 200, body: ["JOIN combines rows according to a condition."] };
      case "/api/v1/materials/":
        return { status: 200, body: [material] };
      case "/api/v1/quizzes/":
        return { status: 200, body: [] };
      case "/api/v1/quizzes/generate":
        return { status: 201, body: {
          id: "practice1", title: "SQL Page 2 Practice", total_questions: 3,
          questions: ["First question?", "Second question?", "Third question?"].map((question_text, index) => ({
            id: String(index), position: index + 1, question_text, options: ["A", "B", "C", "D"],
          })),
        } };
      default:
        return notFoundResponse();
    }
  });
  await page.goto("/dashboard/plan?course=course1");
  await page.getByRole("button", { name: "Read source" }).click();
  await expect(page.getByText("JOIN combines rows according to a condition.")).toBeVisible();
  await page.getByRole("link", { name: "Practice this section" }).click();
  const generation = page.waitForRequest((request) => request.url().endsWith("/quizzes/generate"));
  await page.getByRole("button", { name: "Create 3 practice questions" }).click();
  expect((await generation).postDataJSON()).toEqual({
    document_id: material.id, num_questions: 3, focus: { page_number: 2, chunk_index: null },
  });
  await expect(page.getByRole("heading", { name: "First question?" })).toBeVisible();
});
