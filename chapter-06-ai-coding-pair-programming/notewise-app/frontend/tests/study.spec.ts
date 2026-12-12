import { expect, test } from "@playwright/test";

import { authMeResponse, mockApi, notFoundResponse } from "./api-mocks";

test("deletes only the confirmed course card", async ({ page }) => {
  const course = { name: "AI4LIFE", exam_date: null, daily_minutes: 30 };
  let deletes = 0;
  await mockApi(page, (url, method) => {
    if (url.pathname === "/api/v1/auth/me") return authMeResponse();
    if (url.pathname === "/api/v1/courses/") return { status: 200, body: {
      courses: [{ ...course, id: "with-quiz", quiz_count: 1 }, { ...course, id: "empty", quiz_count: 0 }],
      materials: [],
    } };
    if (url.pathname === "/api/v1/courses/empty" && method === "DELETE") {
      deletes += 1;
      return { status: 204 };
    }
    return notFoundResponse();
  });
  await page.goto("/dashboard/courses");
  const emptyCard = page.getByRole("listitem").filter({ hasText: "0 bộ đề" });
  const remove = emptyCard.getByRole("button", { name: "Xóa môn" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  await expect(emptyCard).toBeVisible();
  expect(deletes).toBe(0);
  page.once("dialog", (dialog) => dialog.accept());
  await remove.click();
  await expect(emptyCard).toHaveCount(0);
  await expect(page.getByText("· 1 bộ đề", { exact: true })).toBeVisible();
  expect(deletes).toBe(1);
});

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
  await page.getByRole("link", { name: "Tải tài liệu lên" }).click();
  await page.locator("#material-upload").setInputFiles({
    name: "SQL.txt", mimeType: "text/plain", buffer: Buffer.from("Tables and joins"),
  });
  await expect(page).toHaveURL(/\/dashboard\/courses\?course=sql$/);
  await expect(page.getByRole("listitem").getByRole("link", { name: "Hỏi đáp AI" })).toHaveAttribute(
    "href", "/dashboard/chat?document=sql-file&course=sql",
  );
  await page.getByRole("link", { name: "Tạo quiz" }).click();
  const quiz = page.getByRole("dialog", { name: "Tạo quiz" });
  await expect(quiz.getByLabel("Tài liệu nguồn")).toHaveValue("sql-file");
  await expect(quiz.getByRole("option", { name: "Biology.txt" })).toHaveCount(0);
});

test("the sample quiz still works from its direct link", async ({ page }) => {
  for (const [path, heading] of [
    ["/", "Ôn thi từ tài liệu của bạn"],
    ["/login", "Đăng nhập"],
    ["/register", "Tạo tài khoản"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(page.locator('a[href="/demo"]')).toHaveCount(0);
  }

  await page.goto("/demo");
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
  await page.getByRole("button", { name: "Đọc nguồn" }).click();
  await expect(page.getByText("JOIN combines rows according to a condition.")).toBeVisible();
  await page.getByRole("link", { name: "Luyện phần này" }).click();
  const generation = page.waitForRequest((request) => request.url().endsWith("/quizzes/generate"));
  await page.getByRole("button", { name: "Tạo 3 câu luyện tập" }).click();
  expect((await generation).postDataJSON()).toEqual({
    document_id: material.id, num_questions: 3, focus: { page_number: 2, chunk_index: null },
  });
  await expect(page.getByRole("heading", { name: /^(First|Second|Third) question\?$/ })).toBeVisible();
});

test("old links still open the selected source in the correct course on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-11-29T10:00:00Z"));
  const otherCourse = { id: "biology", name: "Sinh học", exam_date: null, daily_minutes: 15 };
  const course = { id: "sql", name: "Cơ sở dữ liệu", exam_date: "2026-12-05", daily_minutes: 20 };
  const material = { id: "sql-pdf", title: "SQL.pdf", status: "ready", course_id: course.id };
  const firstPage = { document_id: material.id, document_title: material.title, page_number: 1, chunk_index: null, history: [] };
  const target = { ...firstPage, page_number: 2, history: [{ completed_at: "2026-11-28T12:00:00Z", correct: 1, total: 3 }] };
  await mockApi(page, (url) => {
    switch (url.pathname) {
      case "/api/v1/auth/me":
        return authMeResponse();
      case "/api/v1/courses/":
        return { status: 200, body: { courses: [otherCourse, course], materials: [material] } };
      case "/api/v1/courses/sql/plan":
        return { status: 200, body: { topics: [firstPage, target], days: [{
          date: "2026-11-29", tasks: [firstPage, target].map((topic) => ({ topic, minutes: 10 })),
        }] } };
      case "/api/v1/quizzes/":
        return { status: 200, body: [{
          id: "sql-quiz", title: "Bộ đề SQL", kind: "exam", course_id: course.id,
          total_questions: 5, latest_score: 1, created_at: "2026-11-28T12:00:00Z",
        }] };
      case "/api/v1/materials/sql-pdf/source":
        expect(url.searchParams.get("page_number")).toBe("2");
        return { status: 200, body: ["LEFT JOIN giữ tất cả hàng từ bảng bên trái."] };
      default:
        return notFoundResponse();
    }
  });

  await page.goto("/dashboard/courses?course=sql&tab=plan&focus=sql-pdf%3A2%3A");
  const tabs = page.getByRole("navigation", { name: "Chi tiết môn học" });
  await expect(tabs.getByRole("link", { name: "Bộ đề" })).toHaveAttribute("href", "/dashboard/quiz?course=sql");
  const section = page.getByRole("article", { name: "SQL.pdf · Trang 2" });
  await section.getByRole("button", { name: "Đọc nguồn" }).click();
  await expect(section.getByText("LEFT JOIN giữ tất cả hàng từ bảng bên trái.")).toBeVisible();
  await expect(section.getByRole("link", { name: "Luyện phần này" })).toHaveAttribute(
    "href", "/dashboard/quiz?document=sql-pdf&page=2&course=sql",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await tabs.getByRole("link", { name: "Tiến độ" }).click();
  await expect(page.getByText("1/5 câu đúng")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ôn lại 4 câu sai" })).toBeVisible();
});

test("chat shows the knowledge setting and scrolls long answers inside the transcript", async ({ page }) => {
  const course = { id: "history", name: "Lịch sử", exam_date: null, daily_minutes: 15 };
  const file = { id: "lesson", title: "Lịch sử.txt", course_id: course.id, status: "ready", chunk_count: 3 };
  const answer = "Nội dung trả lời dài. ".repeat(180);
  await mockApi(page, (url) => {
    if (url.pathname === "/api/v1/auth/me") return authMeResponse();
    if (url.pathname === "/api/v1/courses/") return { status: 200, body: { courses: [course], materials: [file] } };
    if (url.pathname === "/api/v1/materials/") return { status: 200, body: [file] };
    if (url.pathname === "/api/v1/rag/query") return { status: 200, body: {
      answer, citations: [], general_knowledge: "Thông tin bổ sung",
    } };
    return notFoundResponse();
  });
  await page.goto("/dashboard/chat");
  const knowledge = page.getByRole("checkbox", { name: "Giải thích thêm bằng kiến thức chung" });
  await expect(knowledge).toBeVisible();
  await expect(knowledge).toBeEnabled();
  await expect(knowledge).not.toBeChecked();
  await knowledge.check();

  const question = page.getByRole("textbox", { name: "Câu hỏi về tài liệu đã chọn" });
  await question.fill("Vì sao sự kiện này quan trọng?");
  const request = page.waitForRequest((request) => request.url().endsWith("/rag/query") && request.method() === "POST");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  expect((await request).postDataJSON()).toMatchObject({ document_ids: [file.id], use_general_knowledge: true });
  expect((await request).postDataJSON()).not.toHaveProperty("course_id");

  const transcript = page.getByRole("log", { name: "Cuộc hỏi đáp" });
  await expect(transcript.getByText("Thông tin bổ sung")).toBeVisible();
  await expect.poll(() => transcript.evaluate((node) =>
    node.scrollHeight > node.clientHeight && node.scrollTop > 0,
  )).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(question).toBeInViewport();
});

test("light and dark palettes keep navigation and review controls readable", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await mockApi(page, (url) => {
    if (url.pathname === "/api/v1/auth/me") return authMeResponse();
    if (url.pathname === "/api/v1/courses/") return { status: 200, body: { courses: [], materials: [] } };
    if (url.pathname === "/api/v1/quizzes/") return { status: 200, body: [{
      id: "deck", title: "Đề ôn thử", kind: "exam", total_questions: 5, latest_score: 2,
      created_at: "2026-12-10T00:00:00Z",
    }] };
    return notFoundResponse();
  });

  await page.goto("/dashboard");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  const materials = nav.getByRole("link", { name: "Tài liệu" });
  const today = nav.getByRole("link", { name: "Hôm nay" });
  const review = page.getByRole("link", { name: /Ôn lại 3 câu sai/ });

  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(248, 247, 242)");
  await expect(review).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(review).toHaveCSS("background-image", /linear-gradient.*rgb\(37, 87, 138\).*rgb\(19, 101, 109\)/);
  await materials.hover();
  await expect(materials).toHaveCSS("color", "rgb(33, 61, 92)");

  await page.getByRole("button", { name: "Tối", exact: true }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(13, 23, 39)");
  await expect(today).toHaveCSS("background-color", "rgb(33, 61, 92)");
  await materials.hover();
  await expect(materials).toHaveCSS("background-color", "rgb(27, 50, 74)");
  await expect(materials).toHaveCSS("color", "rgb(241, 246, 252)");
  await expect(materials.locator("svg")).toHaveCSS("stroke", "rgb(241, 246, 252)");
  await page.mouse.move(500, 10);
  await nav.getByRole("link", { name: "Môn học" }).focus();
  await page.keyboard.press("Tab");
  await expect(materials).toBeFocused();
  await expect(materials).toHaveCSS("outline-color", "rgb(145, 199, 245)");

  await page.reload();
  await expect(page.getByRole("button", { name: "Sáng", exact: true })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(13, 23, 39)");
});


test("displays the exam date as day/month/year and sends an ISO date", async ({ page }) => {
  const course = { id: "cloud", name: "Điện toán đám mây", exam_date: "2026-12-14", daily_minutes: 30 };
  await mockApi(page, (url, method) => {
    if (url.pathname === "/api/v1/auth/me") return authMeResponse();
    if (url.pathname === "/api/v1/courses/") {
      return { status: 200, body: { courses: [course], materials: [] } };
    }
    if (url.pathname === "/api/v1/courses/cloud" && method === "PUT") {
      return { status: 200, body: { ...course, exam_date: "2027-01-03" } };
    }
    return notFoundResponse();
  });

  await page.goto("/dashboard/courses?course=cloud");
  await page.getByText("Cài đặt môn học", { exact: true }).click();
  const date = page.getByLabel("Ngày thi", { exact: true });
  await expect(date).toHaveValue("14/12/2026");
  await date.fill("31/02/2027");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText(/Nhập ngày thi hợp lệ/)).toBeVisible();
  await page.getByLabel("Chọn ngày thi từ lịch").fill("2027-01-03");
  await expect(date).toHaveValue("03/01/2027");
  const saved = page.waitForRequest((request) => request.method() === "PUT");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  expect((await saved).postDataJSON()).toMatchObject({ exam_date: "2027-01-03" });
});
