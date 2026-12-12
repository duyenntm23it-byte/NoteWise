import { expect, test } from "@playwright/test";

import { authMeResponse, mockApi, mockToken, notFoundResponse } from "./api-mocks";

test("uses a private guest session and keeps it through sign-in", async ({ page }) => {
  const course = { id: "ai4life", name: "AI4LIFE", exam_date: null, daily_minutes: 30 };
  const guestToken = "guest.frontend-test";
  const document = { id: "guest-material", title: "my-notes.txt", status: "ready", file_type: "txt" };
  let saved = false;
  let courseCreated = false;
  await mockApi(page, (url, method) => {
    switch (url.pathname) {
      case "/api/v1/auth/guest":
        return { status: 201, body: { access_token: guestToken, token_type: "bearer" } };
      case "/api/v1/auth/token":
        return { status: 200, body: { access_token: mockToken, token_type: "bearer" } };
      case "/api/v1/auth/me":
        return authMeResponse();
      case "/api/v1/materials/":
        return { status: 200, body: [] };
      case "/api/v1/materials/upload":
        return { status: 201, body: document };
      case "/api/v1/courses/":
        if (method === "POST") {
          courseCreated = true;
          return { status: 201, body: course };
        }
        return { status: 200, body: { courses: courseCreated ? [course] : [], materials: [] } };
      case "/api/v1/quizzes/":
        return { status: 200, body: [] };
      case "/api/v1/auth/guest/save":
        saved = method === "POST";
        return { status: 204 };
      default:
        return notFoundResponse();
    }
  }, false);

  await page.goto("/");
  await page.getByRole("link", { name: "Tải tài liệu lên" }).click();
  await expect(page.getByRole("heading", { name: "Kho tài liệu" })).toBeVisible();
  const upload = page.waitForRequest((request) => request.url().endsWith("/materials/upload"));
  await page.locator('input[type="file"]').setInputFiles({
    name: "my-notes.txt", mimeType: "text/plain", buffer: Buffer.from("Tài liệu của khách."),
  });
  expect((await upload).headers().authorization).toBe(`Bearer ${guestToken}`);
  await page.getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await page.getByLabel("Email").fill("learner@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("example-password");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lưu vào môn" })).toBeVisible();
  await page.getByRole("link", { name: "Đến Môn học" }).click();
  await page.getByLabel("Tên môn học").fill(course.name);
  await page.getByRole("button", { name: "Tạo môn học" }).click();
  await expect(page.getByRole("heading", { name: "Lưu vào môn" })).toBeVisible();
  await page.getByLabel("Môn học").selectOption(course.id);
  const transfer = page.waitForRequest((request) => request.url().endsWith("/auth/guest/save"));
  await page.getByRole("button", { name: "Lưu dữ liệu" }).click();
  expect((await transfer).postDataJSON()).toEqual({ guest_token: guestToken, course_id: course.id });
  await expect(page.getByRole("heading", { name: "Kết quả làm đề" })).toBeVisible();
  expect(saved).toBe(true);
});
