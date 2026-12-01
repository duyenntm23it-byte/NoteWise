import type { Page } from "@playwright/test";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
export const mockToken = "notewise-playwright-token";
const mockUser = {
  id: "10000000-0000-4000-8000-000000000001",
  email: "learner@example.com",
};

export interface MockResponse {
  status: number;
  body?: Record<string, unknown> | unknown[];
}

export type ApiMock = (
  url: URL,
  method: string,
) => MockResponse | Promise<MockResponse>;

export function authMeResponse(): MockResponse {
  return { status: 200, body: mockUser };
}

export function notFoundResponse(): MockResponse {
  return { status: 404, body: { detail: "Not found" } };
}

export async function mockApi(page: Page, handler: ApiMock, seedSession = true) {
  if (seedSession) {
    await page.addInitScript((token) => {
      if (window.top === window) {
        window.sessionStorage.setItem("notewise_access_token", token);
      }
    }, mockToken);
  }

  const corsHeaders = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
  };

  await page.route(`${apiBaseUrl}/api/v1/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const response =
      method === "OPTIONS"
        ? { status: 204 }
        : await handler(new URL(request.url()), method);
    await route.fulfill({
      status: response.status,
      headers: corsHeaders,
      json: response.body,
    });
  });
}
