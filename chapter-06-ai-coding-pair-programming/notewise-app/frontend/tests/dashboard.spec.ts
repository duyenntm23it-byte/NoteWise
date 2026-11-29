import { expect, test } from "@playwright/test";

import { authMeResponse, mockApi, mockToken, notFoundResponse } from "./api-mocks";

test("registration requires a separate sign-in before opening the dashboard", async ({ page }) => {
  await mockApi(
    page,
    (url, method) => {
      if (url.pathname === "/api/v1/auth/register" && method === "POST") {
        return {
          status: 201,
          body: {
            access_token: mockToken,
            token_type: "bearer",
            user: authMeResponse().body,
          },
        };
      }
      return notFoundResponse();
    },
    false,
  );

  await page.goto("/register");
  await page.getByLabel("Email").fill("learner@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("playwright-test-only");
  await page.getByRole("button", { name: "Tạo tài khoản", exact: true }).click();

  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("notewise_access_token"))).toBeNull();
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/login");
});

test("signs in and opens the dashboard", async ({ page }) => {
  await mockApi(
    page,
    (url, method) => {
      if (url.pathname === "/api/v1/auth/token" && method === "POST") {
        return {
          status: 200,
          body: { access_token: mockToken, token_type: "bearer" },
        };
      }
      if (url.pathname === "/api/v1/auth/me" && method === "GET") {
        return authMeResponse();
      }
      if (url.pathname === "/api/v1/courses/") {
        return { status: 200, body: { courses: [], materials: [] } };
      }
      if (url.pathname === "/api/v1/quizzes/") {
        return { status: 200, body: [] };
      }
      return notFoundResponse();
    },
    false,
  );

  await page.goto("/login");
  await page.getByLabel("Email").fill("learner@example.com");
  await page.getByLabel("Mật khẩu").fill("playwright-test-only");
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tạo môn học" })).toHaveAttribute("href", "/dashboard/courses?new=1");
});
