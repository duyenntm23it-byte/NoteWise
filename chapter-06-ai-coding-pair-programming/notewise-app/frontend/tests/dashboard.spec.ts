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
  await page.getByLabel("Email address").fill("learner@example.com");
  await page.getByLabel("Password", { exact: true }).fill("playwright-test-only");
  await page.getByRole("button", { name: "Create account", exact: true }).click();

  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { name: "Sign in to NoteWise" })).toBeVisible();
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
      return notFoundResponse();
    },
    false,
  );

  await page.goto("/login");
  await page.getByLabel("Email address").fill("learner@example.com");
  await page.getByLabel("Password").fill("playwright-test-only");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});
