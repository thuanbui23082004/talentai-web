import { expect, test } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
  stopAuth = await startSubscriptionAuthServer({
    role: "CANDIDATE",
    displayName: "CV Management Test",
  });
});
test.afterAll(async () => {
  await stopAuth?.();
});

test("editor documents appear in My CVs and support rename, duplicate and delete without polluting uploaded resumes", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.request.post("/api/bff/auth/register", {
    data: {
      email: "cv-list@example.test",
      password: "TalentAI123!",
      fullName: "CV Management Test",
      role: "candidate",
      acceptedPrivacyPolicy: true,
    },
  });
  await page.goto("/candidate/cv");
  await expect(page.getByRole("heading", { name: "CV của tôi", level: 1, exact: true })).toBeVisible();
  await expect(page.locator("#cv-template-library")).toHaveCount(0);
  await page.getByRole("link", { name: "Tạo CV từ mẫu", exact: true }).click();
  await expect(page).toHaveURL(/\/candidate\/cv\/templates$/);
  await expect(page.getByRole("region", { name: "CV đang được tạo từ mẫu", exact: true })).toHaveCount(0);
  await page
    .getByRole("button", { name: /Dùng mẫu/ })
    .first()
    .click();
  await expect(page.locator(".tiptap")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Trở về CV của tôi" }).click();
  const list = page.getByRole("region", { name: "CV đang được tạo từ mẫu", exact: true });
  const first = list.getByRole("article").first();
  await first.getByRole("button", { name: /Đổi tên/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Tên CV" })
    .fill("CV đã đổi tên");
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(
    list.getByRole("link", { name: "CV đã đổi tên", exact: true }),
  ).toBeVisible();
  await list
    .getByRole("article")
    .filter({ hasText: "CV đã đổi tên" })
    .getByRole("button", { name: /Nhân bản/ })
    .click();
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(
    list.getByRole("link", { name: "CV đã đổi tên - bản sao", exact: true }),
  ).toBeVisible();
  expect(await list.getByRole("article").evaluateAll((cards) =>
    Math.abs(cards[0].getBoundingClientRect().y - cards[1].getBoundingClientRect().y) < 1,
  )).toBe(true);
  await list
    .getByRole("article")
    .filter({ hasText: "CV đã đổi tên - bản sao" })
    .getByRole("button", { name: /Xóa/ })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xóa CV", exact: true })
    .click();
  await expect(
    list.getByRole("link", { name: "CV đã đổi tên - bản sao", exact: true }),
  ).toHaveCount(0);
  expect(await (await page.request.get("/api/bff/cvs")).json()).toEqual([]);
  await page.getByRole("link", { name: "Tạo CV từ mẫu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Dùng mẫu/ }).first()).toBeEnabled();
});

test("CV submenu separates My CVs and the two-column template library on desktop and mobile", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  await page.request.post("/api/bff/auth/register", {
    data: {
      email: "cv-navigation@example.test",
      password: "TalentAI123!",
      fullName: "CV Navigation Test",
      role: "candidate",
      acceptedPrivacyPolicy: true,
    },
  });
  await page.setViewportSize({ width: 1440, height: 1050 });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (/\/api\/bff\/(cv-documents|cv-templates|cvs)(\?|$)/.test(request.url()))
      requests.push(new URL(request.url()).pathname);
  });
  await page.goto("/candidate/cv");
  await expect(page.getByRole("region", { name: "CV đang được tạo từ mẫu", exact: true })).toBeVisible();
  await expect(page.locator("#cv-template-library")).toHaveCount(0);
  expect(requests).not.toContain("/api/bff/cv-templates");
  const sidebar = page.getByRole("complementary", { name: "Thanh bên ứng viên", exact: true });
  const group = sidebar.locator("summary").filter({ hasText: "Quản lý CV" });
  await expect(group).toHaveAttribute("aria-expanded", "true");
  await group.click();
  await expect(sidebar.getByRole("link", { name: "Mẫu CV", exact: true })).toBeHidden();
  await expect(page).toHaveURL(/\/candidate\/cv$/);
  await group.click();
  await expect(sidebar.getByRole("link", { name: "CV của tôi", exact: true })).toHaveAttribute("aria-current", "page");
  requests.length = 0;
  await sidebar.getByRole("link", { name: "Mẫu CV", exact: true }).click();
  await expect(page).toHaveURL(/\/candidate\/cv\/templates$/);
  await expect(page.getByRole("heading", { name: "Mẫu CV", exact: true, level: 1 })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Mẫu CV", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(sidebar.getByRole("link", { name: "CV của tôi", exact: true })).not.toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "CV đang được tạo từ mẫu", exact: true })).toHaveCount(0);
  const cards = page.locator("#cv-template-library article");
  await expect(cards).toHaveCount(6);
  expect(requests).not.toContain("/api/bff/cv-documents");
  expect(requests).not.toContain("/api/bff/cvs");
  const bounds = await cards.evaluateAll((elements) => elements.map((element) => {
    const { x, y } = element.getBoundingClientRect();
    return { x, y };
  }));
  expect(Math.abs(bounds[0].y - bounds[1].y)).toBeLessThan(1);
  expect(bounds[1].x).toBeGreaterThan(bounds[0].x);
  expect(bounds[2].y).toBeGreaterThan(bounds[0].y);
  await page.screenshot({ path: info.outputPath("cv-templates-desktop.png"), fullPage: true });
  await sidebar.getByRole("button", { name: "Thu gọn sidebar", exact: true }).click();
  await sidebar.getByRole("button", { name: "Quản lý CV", exact: true }).click();
  await expect(sidebar.getByRole("link", { name: "CV của tôi", exact: true })).toBeVisible();
  await sidebar.getByRole("link", { name: "CV của tôi", exact: true }).click();
  await expect(page).toHaveURL(/\/candidate\/cv$/);
  await expect(page.getByRole("heading", { name: "CV của tôi", exact: true, level: 1 })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath("my-cvs-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 375, height: 950 });
  await page.getByRole("button", { name: "Mở menu ứng viên", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Menu ứng viên", exact: true });
  await expect(drawer.getByRole("link", { name: "CV của tôi", exact: true })).toHaveAttribute("aria-current", "page");
  await drawer.getByRole("link", { name: "Mẫu CV", exact: true }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/candidate\/cv\/templates$/);
  const first = (await cards.nth(0).boundingBox())!;
  const second = (await cards.nth(1).boundingBox())!;
  expect(second.y).toBeGreaterThan(first.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: info.outputPath("cv-templates-mobile.png") });
  await page.getByRole("main").getByRole("link", { name: "CV của tôi", exact: true }).click();
  await expect(page).toHaveURL(/\/candidate\/cv$/);
  await expect(page.getByRole("heading", { name: "CV của tôi", exact: true, level: 1 })).toBeVisible();
  await page.screenshot({ path: info.outputPath("my-cvs-mobile.png") });
  // Use a fresh session so cached account queries cannot race the anonymous redirect.
  const anonymous = await browser.newContext({ baseURL: "http://127.0.0.1:3100" });
  try {
    const anonymousPage = await anonymous.newPage();
    await anonymousPage.goto("/candidate/cv/templates");
    await expect(anonymousPage).toHaveURL(/\/login$/);
  } finally {
    await anonymous.close();
  }
});
