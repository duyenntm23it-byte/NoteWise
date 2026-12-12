import { expect, test } from "@playwright/test";

import { authMeResponse, mockApi, notFoundResponse } from "./api-mocks";

test("saves a chat, reopens it after reload and starts a separate conversation", async ({ page }) => {
  const source = { id: "notes", title: "Notes.pdf", status: "ready", chunk_count: 3 };
  const question = "Cách ôn bài?";
  const summary = { id: "chat-1", title: question, updated_at: "2026-12-12T09:00:00Z" };
  const answer = { answer: "Hãy tự kiểm tra kiến thức.", citations: [] };
  let saved = false;
  await mockApi(page, (url) => {
    switch (url.pathname) {
      case "/api/v1/auth/me": return authMeResponse();
      case "/api/v1/materials/": return { status: 200, body: [source] };
      case "/api/v1/courses/": return { status: 200, body: { courses: [], materials: [] } };
      case "/api/v1/rag/conversations": return { status: 200, body: saved ? [summary] : [] };
      case "/api/v1/rag/conversations/chat-1":
        return { status: 200, body: {
          ...summary, course_id: null, document_ids: [source.id], use_general_knowledge: false,
          exchanges: [{ question, response: answer }],
        } };
      case "/api/v1/rag/query":
        saved = true;
        return { status: 200, body: { ...answer, conversation: summary } };
      default: return notFoundResponse();
    }
  });

  await page.goto("/dashboard/chat");
  await expect(page.getByRole("heading", { name: "Lịch sử trò chuyện" })).toBeVisible();
  const composer = page.getByRole("textbox", { name: "Câu hỏi về tài liệu đã chọn" });
  await composer.fill(question);
  const sent = page.waitForRequest((request) => request.url().endsWith("/rag/query"));
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  expect((await sent).postDataJSON()).toMatchObject({ question, save_conversation: true });
  const previous = page.getByRole("button", { name: question, exact: true });
  await expect(previous).toHaveAttribute("aria-current", "true");

  await page.reload();
  await previous.click();
  await expect(page.getByRole("log").getByText(answer.answer)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Notes.pdf/ })).toBeChecked();

  await page.getByRole("button", { name: "Cuộc trò chuyện mới" }).click();
  await expect(page.getByRole("log").getByText(answer.answer)).toHaveCount(0);
  await expect(previous).toBeVisible();
  await expect(composer).toBeFocused();
});
