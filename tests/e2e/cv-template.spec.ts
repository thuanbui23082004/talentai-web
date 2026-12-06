import { expect, test } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import type { Editor } from "@tiptap/core";
import type { CvNode } from "@/lib/cv-document/model";
import { CV_TEMPLATES } from "@/lib/cv-document/templates";
import { CV_DOCUMENT_CSS, renderCvHtml, snapshotContent } from "@/lib/cv-document/renderer";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
  stopAuth = await startSubscriptionAuthServer({
    role: "CANDIDATE",
    displayName: "CV Templates Test",
  });
});

for (const [index, template] of CV_TEMPLATES.entries()) {
  test(`${template.id} keeps its reference layout through editing, preview and PDF`, async ({ page, context }, info) => {
    test.setTimeout(120_000);
    await page.request.post("/api/bff/auth/register", {
      timeout: 90_000,
      data: {
        email: `cv-style-${index}@example.test`,
        password: "TalentAI123!",
        fullName: "CV Templates Test",
        role: "candidate",
        acceptedPrivacyPolicy: true,
      },
    });
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto("/candidate/cv/templates");
    await page.locator("#cv-template-library").getByRole("button", { name: /Dùng mẫu/ }).nth(index).click();
    await expect(page).toHaveURL(/\/cv\/editor\/[a-f0-9]{24}$/, { timeout: 60_000 });
    await expect(page.locator(".tiptap")).toBeVisible({ timeout: 60_000 });
    const content = snapshotContent(await page.locator(".tiptap").evaluate((element) =>
      (element as HTMLElement & { editor: Editor }).editor.getJSON() as CvNode,
    ));
    expect(content.attrs!.layout).toEqual({ mode: template.mode, leftWidthPercent: template.leftWidthPercent });
    expect(content.content!.map((column) => column.attrs!.key)).toEqual(
      template.mode === "one-column" ? ["main"] : template.top.length ? ["top", "left", "right"] : ["left", "right"],
    );
    await writeFile(info.outputPath(`${template.id}.json`), JSON.stringify(content, null, 2));
    if (["modern-3", "modern-4"].includes(template.id)) {
      const summary = (await page.locator('.tiptap [data-section-kind="summary"]').boundingBox())!;
      const avatar = (await page.locator('.tiptap .cv-avatar-block').boundingBox())!;
      if (template.id === "modern-3") expect(summary.x + summary.width).toBeLessThanOrEqual(avatar.x);
      else expect(avatar.x + avatar.width).toBeLessThanOrEqual(summary.x);
    }
    if (template.id === "modern-2") {
      await expect(page.locator('.tiptap [data-section-kind="education"] [data-key="heading"] p')).toHaveCSS("text-align", "center");
    }
    if (template.id === "modern-5") {
      const top = page.locator('.tiptap [data-column="top"]');
      const left = page.locator('.tiptap [data-column="left"]');
      const right = page.locator('.tiptap [data-column="right"]');
      await expect(top).toHaveCSS("background-color", "rgb(124, 122, 120)");
      await expect(left).toHaveCSS("background-color", "rgb(252, 248, 225)");
      await expect(right).toHaveCSS("background-color", "rgb(53, 58, 61)");
      const header = (await top.boundingBox())!;
      const body = (await left.boundingBox())!;
      expect(header.y + header.height).toBeLessThanOrEqual(body.y + 1);
      expect(header.width).toBeGreaterThan(body.width);
      await expect(right.locator('.cv-avatar-frame')).toHaveCSS("border-radius", "50%");
      const education = left.locator('[data-section-kind="education"]');
      const school = (await education.locator('[data-key="head"]').boundingBox())!;
      const start = (await education.locator('[data-key="timeStart"]').boundingBox())!;
      expect(school.x + school.width).toBeLessThanOrEqual(start.x);
      await page.getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator(".cv-avatar-crop-viewport")).toHaveAttribute("data-round", "true");
      await dialog.getByRole("button", { name: "Đóng lại", exact: true }).click();
    }
    let calls = 0;
    page.on("request", (request) => { if (/\/api\/bff\/cv-(documents|templates)/.test(request.url())) calls++; });
    if (template.id === "modern-5") {
      const skill = page.locator('.tiptap [data-section-kind="skills"] .cv-item').first();
      await skill.locator('[data-key="desc"]').fill("65%");
      await expect(skill).toHaveAttribute("data-skill-level", "65");
      await expect(skill).toHaveCSS("--cv-skill-level", "65%");
    }
    const name = page.locator('.tiptap [data-key="fullName"]');
    await name.click();
    await name.fill("Nguyễn Minh An — Đã chỉnh sửa");
    await page.getByRole("button", { name: "Bố cục CV", exact: true }).click();
    if (template.top.length) await expect(page.locator('.cv-layout-list[data-column="top"]')).toContainText("Đầu trang");
    await page.screenshot({ path: info.outputPath(`${template.id}-editor.png`) });
    await page.getByRole("button", { name: "Xem trước CV" }).click();
    const preview = page.getByRole("dialog");
    await expect(preview).toContainText("Nguyễn Minh An — Đã chỉnh sửa");
    await expect(preview.locator(".cv-node-actions")).toHaveCount(0);
    if (template.id === "modern-5")
      await expect(preview.locator('[data-section-kind="skills"] .cv-item').first()).toHaveAttribute("data-skill-level", "65");
    expect(calls).toBe(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.locator(".cv-editor-message")).toContainText("Đã lưu CV");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Tải PDF", exact: true }).click();
    await (await downloadPromise).saveAs(info.outputPath(`${template.id}.pdf`));
    await page.reload();
    await expect(name).toHaveText("Nguyễn Minh An — Đã chỉnh sửa");
    if (template.id === "modern-5")
      await expect(page.locator('.tiptap [data-section-kind="skills"] .cv-item').first()).toHaveAttribute("data-skill-level", "65");
    if (template.id === "modern-5") {
      await page.setViewportSize({ width: 375, height: 950 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      await page.screenshot({ path: info.outputPath("modern-5-mobile.png") });
    }
    const cleanPage = await context.newPage();
    const font = await readFile("src/assets/fonts/inter-variable.ttf");
    await cleanPage.setViewportSize({ width: 820, height: 1150 });
    await cleanPage.setContent(`<style>@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/ttf;base64,${font.toString("base64")})}body{margin:0}${CV_DOCUMENT_CSS}</style>${renderCvHtml(content)}`);
    await cleanPage.evaluate(() => document.fonts.ready);
    await cleanPage.locator(".cv-editor-paper").screenshot({ path: info.outputPath(`${template.id}.png`) });
    await cleanPage.close();
  });
}
test.afterAll(async () => {
  await stopAuth?.();
});

test("template catalog has six choices, handles an API error and retries", async ({
  page,
}, info) => {
  await page.request.post("/api/bff/auth/register", {
    data: {
      email: "cv-catalog@example.test",
      password: "TalentAI123!",
      fullName: "CV Templates Test",
      role: "candidate",
      acceptedPrivacyPolicy: true,
    },
  });
  await page.route("**/api/bff/cv-templates", (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: "SERVICE_UNAVAILABLE", message: "Unavailable" } },
    }),
  );
  await page.goto("/candidate/cv/templates");
  const catalog = page.locator("#cv-template-library");
  await expect(catalog).toContainText("Không tải được mẫu");
  await page.unroute("**/api/bff/cv-templates");
  await catalog.getByRole("button", { name: "Thử lại" }).click();
  await expect(catalog.getByRole("button", { name: /Dùng mẫu/ })).toHaveCount(
    6,
  );
  await expect(catalog.getByRole("article")).toHaveCount(6);
  await expect(catalog.locator("img")).toHaveCount(6);
  await expect.poll(() => catalog.locator("img").evaluateAll((images) =>
    images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0),
  )).toBe(true);
  await catalog.screenshot({ path: info.outputPath("cv-template-catalog.png") });
  await page.setViewportSize({ width: 375, height: 900 });
  await catalog.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: info.outputPath("cv-template-catalog-mobile.png") });
});
