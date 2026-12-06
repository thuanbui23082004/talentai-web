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
  await page
    .getByRole("button", { name: /Dùng mẫu/ })
    .first()
    .click();
  await expect(page.locator(".tiptap")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Trở về CV của tôi" }).click();
  const list = page.getByRole("region", { name: "CV tạo từ mẫu", exact: true });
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
});
