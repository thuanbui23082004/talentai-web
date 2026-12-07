import { expect, test, type Page, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import type { Editor } from "@tiptap/core";
import type { CvNode } from "@/lib/cv-document/model";
import { documentBlocks } from "@/lib/cv-document/layout";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
  stopAuth = await startSubscriptionAuthServer({
    role: "CANDIDATE",
    displayName: "Ứng viên CV Editor",
  });
});
test.afterAll(async () => {
  await stopAuth?.();
});
test.setTimeout(120_000);
// General editing scenarios use a one-column skin; template layout checks live in cv-template.spec.ts.
async function openEditor(page: Page, templateIndex = 5) {
  await page.goto("/jobs", { waitUntil: "domcontentloaded" });
  const response = await page.request.post("/api/bff/auth/register", {
    timeout: 90_000,
    data: {
      email: "cv-editor@example.test",
      password: "TalentAI123!",
      fullName: "Ứng viên CV Editor",
      role: "candidate",
      acceptedPrivacyPolicy: true,
    },
  });
  expect(response.status()).toBe(201);
  await page.goto("/candidate/cv/templates", { waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: /Dùng mẫu/ })
    .nth(templateIndex)
    .click();
  await expect(page).toHaveURL(/\/cv\/editor\/[a-f0-9]{24}$/, {
    timeout: 60_000,
  });
  await expect(page.locator(".tiptap")).toBeVisible({ timeout: 60_000 });
  await page.locator('.tiptap [data-key="fullName"]').click();
}
async function readAvatarFrame(page: Page) {
  return page.locator(".tiptap").evaluate((element) => {
    const content = (element as HTMLElement & { editor: Editor }).editor.getJSON() as CvNode;
    return content.content!.flatMap((column) => column.content ?? [])
      .find((node) => node.type === "cvAvatar")!.attrs!.frame!;
  });
}
async function pointerDrag(
  page: Page,
  handle: Locator,
  destination: Locator,
  edge: "top" | "bottom" = "top",
) {
  await handle.scrollIntoViewIfNeeded();
  await handle.hover();
  const source = (await handle.boundingBox())!;
  const target = (await destination.boundingBox())!;
  await page.mouse.move(
    source.x + source.width / 2,
    source.y + source.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    source.x + source.width / 2 + 10,
    source.y + source.height / 2 + 10,
    { steps: 3 },
  );
  await page.mouse.move(
    target.x + Math.min(30, target.width / 2),
    edge === "top" ? target.y + 2 : target.y + target.height - 2,
    { steps: 15 },
  );
  await expect(page.locator(".cv-drop-slot")).toBeVisible();
  const movedTarget = (await destination.boundingBox())!;
  await page.mouse.move(
    movedTarget.x + Math.min(30, movedTarget.width / 2),
    edge === "top" ? movedTarget.y + 2 : movedTarget.y + movedTarget.height - 2,
    { steps: 5 },
  );
  await page.mouse.up();
}

test("inline editing, fixed items, locale, history, save/reopen, avatar and real PDF", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openEditor(page);
  await page.screenshot({
    path: info.outputPath("cv-editor-desktop-initial.png"),
  });
  let calls = 0;
  page.on("request", (request) => {
    if (/\/api\/bff\/cv-(documents|templates)/.test(request.url())) calls++;
  });
  const name = page.locator('.tiptap [data-key="fullName"]');
  await name.fill("Nguyễn Review CV");
  const section = page.locator('.tiptap [data-section-kind="education"]');
  const originalItemText = await section
    .locator(".cv-item-content")
    .first()
    .innerText();
  await section.getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(section.locator(".cv-item")).toHaveCount(2);
  const second = section.locator(".cv-item").nth(1);
  await second.locator('[data-key="head"]').fill("Trường học thứ hai");
  await second.locator('[data-key="timeStart"]').fill("2026");
  await second.locator('[data-key="timeEnd"]').fill("Nay");
  await second.locator('[data-key="subhead"]').fill("Chuyên ngành CNPM");
  await second
    .locator('[data-key="desc"]')
    .fill("Nội dung mô tả không được dịch");
  const description = second.locator('[data-key="desc"]');
  await description.click();
  await description.evaluate((element) => {
    const data = new DataTransfer();
    data.setData(
      "text/html",
      '<p style="color:rgb(255,0,0)"><strong>Nội dung dán</strong><script>alert(1)</script></p>',
    );
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(description).toContainText("Nội dung dán");
  await description.fill("Nội dung mô tả không được dịch");
  await description.click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.getByRole("button", { name: "In đậm", exact: true }).click();
  await expect(description.locator("strong")).toContainText("Nội dung mô tả");
  await page.getByRole("button", { name: "In nghiêng", exact: true }).click();
  await page.getByRole("button", { name: "Gạch chân", exact: true }).click();
  await page.getByLabel("Font văn bản đang chọn").selectOption("Georgia");
  await page.getByLabel("Cỡ chữ văn bản đang chọn").selectOption("16px");
  await page
    .getByRole("button", { name: "Danh sách dấu đầu dòng", exact: true })
    .click();
  await expect(description.locator("ul")).toHaveCount(1);
  await page.getByRole("button", { name: "Căn phải", exact: true }).click();
  await expect(description.locator("p")).toHaveCSS("text-align", "right");
  const editedItem = section
    .locator(".cv-item")
    .filter({ hasText: "Trường học thứ hai" });
  await editedItem
    .getByRole("button", { name: "Đưa mục nhỏ lên", exact: true })
    .click();
  await expect(
    section.locator('.cv-item [data-key="head"]').first(),
  ).toHaveText("Trường học thứ hai");
  await editedItem
    .getByRole("button", { name: "Đưa mục nhỏ xuống", exact: true })
    .click();
  page.once("dialog", (dialog) => dialog.accept());
  await editedItem
    .getByRole("button", { name: "Xóa mục nhỏ", exact: true })
    .click();
  await expect(section.locator(".cv-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(section.locator(".cv-item")).toHaveCount(2);
  await page.getByLabel("Ngôn ngữ tiêu đề mục lớn").selectOption("en");
  await expect(section.locator('[data-key="heading"]')).toHaveText("Education");
  expect(await section.locator(".cv-item-content").first().innerText()).toBe(
    originalItemText,
  );
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(section.locator('[data-key="heading"]')).toHaveText("Học vấn");
  await page.getByRole("button", { name: "Làm lại", exact: true }).click();
  await expect(section.locator('[data-key="heading"]')).toHaveText("Education");
  await page.getByRole("button", { name: "Xem trước CV" }).click();
  await expect(page.getByRole("dialog")).toContainText("Trường học thứ hai");
  await page.keyboard.press("Escape");
  expect(calls).toBe(0);
  const canvasBeforeSave = await page.locator(".cv-editor-canvas").boundingBox();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  const savedToast = page.locator('.ui-toast:not([data-ending])').first();
  await expect(savedToast).toContainText("Đã lưu CV");
  expect((await page.locator(".cv-editor-canvas").boundingBox())?.y).toBe(canvasBeforeSave?.y);
  const toastBox = (await savedToast.boundingBox())!;
  expect(toastBox.x + toastBox.width).toBeGreaterThan(page.viewportSize()!.width - 40);
  expect(toastBox.y + toastBox.height).toBeGreaterThan(page.viewportSize()!.height - 40);
  await expect(page.locator(".cv-editor-message")).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.tiptap [data-key="fullName"]')).toHaveText(
    "Nguyễn Review CV",
  );
  await expect(
    page
      .locator('.tiptap [data-key="head"]')
      .filter({ hasText: "Trường học thứ hai" }),
  ).toHaveCount(1);
  const png = await sharp({
    create: { width: 120, height: 120, channels: 3, background: "#6525C5" },
  })
    .png()
    .toBuffer();
  await page.getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true }).click();
  await page.getByRole("dialog")
    .getByLabel("Chọn ảnh đại diện trong hộp thoại")
    .setInputFiles({ name: "avatar.png", mimeType: "image/png", buffer: png });
  await page.getByRole("dialog").getByRole("button", { name: "Hoàn tất", exact: true }).click();
  await expect(page.locator(".tiptap img.cv-avatar")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải PDF" }).click();
  const download = await downloadPromise;
  const filename = info.outputPath("cv-editor.pdf");
  await download.saveAs(filename);
  const pdf = await readFile(filename);
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  expect(pdf.toString("latin1")).toContain("/ToUnicode");
  await page.screenshot({ path: info.outputPath("cv-editor-desktop.png") });
  const timePosition = await second
    .locator('[data-key="timeStart"]')
    .boundingBox();
  const headPosition = await second.locator('[data-key="head"]').boundingBox();
  expect(timePosition!.x).toBeLessThan(headPosition!.x);
  await page
    .locator('.tiptap [data-key="desc"]')
    .last()
    .fill("Mô tả dự án dài để kiểm tra phân trang. ".repeat(400));
  page.once("dialog", (dialog) => dialog.accept());
  const longDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải PDF" }).click();
  const longPdfPath = info.outputPath("cv-editor-multi-page.pdf");
  await (await longDownloadPromise).saveAs(longPdfPath);
  const longPdf = (await readFile(longPdfPath)).toString("latin1");
  expect(longPdf.match(/\/Type \/Page\b/g)!.length).toBeGreaterThan(1);
});

test("readable sidebar panels and a bare scrollable CV preview fit desktop and mobile", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await openEditor(page, 0);
  const sidebar = page.locator(".cv-editor-sidebar");
  expect((await sidebar.boundingBox())!.width).toBeGreaterThanOrEqual(340);
  let calls = 0;
  page.on("request", (request) => {
    if (/\/api\/bff\/cv-(documents|templates)/.test(request.url())) calls++;
  });
  for (const [name, file] of [["Thiết kế & Font", "design"], ["Thêm mục", "sections"], ["Bố cục CV", "layout"]]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.screenshot({ path: info.outputPath(`sidebar-${file}.png`) });
  }
  await page.getByRole("button", { name: "Xem trước CV", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Xem trước CV", exact: true });
  const viewport = dialog.locator(".cv-preview-viewport");
  await expect(dialog).toBeVisible();
  await expect.poll(() => viewport.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  const paper = (await dialog.locator(".cv-preview-paper").boundingBox())!;
  const frame = (await viewport.boundingBox())!;
  expect(Math.abs(paper.y - frame.y)).toBeLessThan(1);
  expect(Math.abs(paper.x - frame.x)).toBeLessThan(1);
  await page.screenshot({ path: info.outputPath("preview-desktop.png") });
  await viewport.evaluate((element) => { element.scrollTop = 300; });
  expect(await viewport.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.setViewportSize({ width: 375, height: 900 });
  await page.getByRole("button", { name: "Xem trước CV", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect.poll(() => viewport.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  expect((await dialog.boundingBox())!.width).toBeLessThanOrEqual(375);
  await page.screenshot({ path: info.outputPath("preview-mobile.png") });
  await page.keyboard.press("Escape");
  expect(calls).toBe(0);
});

test("unknown save is reconciled without dropping text typed while the save was in flight", async ({
  page,
}) => {
  await openEditor(page);
  const name = page.locator('.tiptap [data-key="fullName"]');
  await name.fill("Nội dung đã gửi");
  let committed!: () => void;
  const committedPromise = new Promise<void>((resolve) => {
    committed = resolve;
  });
  let release!: () => void;
  const releasePromise = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/bff/cv-documents/*", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    await route.fetch();
    committed();
    await releasePromise;
    await route.abort("failed");
  });
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await committedPromise;
  await name.fill("Nội dung gõ thêm trong lúc lưu");
  release();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText(
    "Chưa xác định",
  );
  await page.unroute("**/api/bff/cv-documents/*");
  await page.getByRole("button", { name: "Kiểm tra trạng thái lưu" }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã xác nhận");
  await expect(name).toHaveText("Nội dung gõ thêm trong lúc lưu");
  await expect(page.getByRole("status")).toContainText("Có thay đổi chưa lưu");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã lưu CV");
});
test("two tabs keep local content on conflict and allow saving a new document", async ({
  page,
}) => {
  await openEditor(page);
  const other = await page.context().newPage();
  await other.goto(page.url());
  await expect(other.locator(".tiptap")).toBeVisible();
  await other.locator('.tiptap [data-key="fullName"]').click();
  await page.locator('.tiptap [data-key="fullName"]').fill("Bản của tab A");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã lưu CV");
  await other.locator('.tiptap [data-key="fullName"]').fill("Bản của tab B");
  await other.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(other.locator('.ui-toast:not([data-ending])').first()).toContainText("tab khác");
  await expect(other.locator('.tiptap [data-key="fullName"]')).toHaveText(
    "Bản của tab B",
  );
  const oldUrl = other.url();
  await other.getByRole("button", { name: "Lưu thành CV mới" }).click();
  await expect(other).not.toHaveURL(oldUrl);
  await expect(other.locator('.tiptap [data-key="fullName"]')).toHaveText(
    "Bản của tab B",
  );
  await other.close();
});
test("guest protection and mobile panel/preview fit 375px", async ({
  page,
}, info) => {
  await page.goto("/candidate/cv/editor/000000000000000000000001");
  await expect(page).toHaveURL(/\/login$/);
  await page.setViewportSize({ width: 375, height: 900 });
  await openEditor(page);
  await page.getByRole("button", { name: "Thiết kế & Font" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByLabel("Ngôn ngữ tiêu đề mục lớn")
    .selectOption("en");
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("cv-editor-mobile.png") });
  const originalZoom = await page.locator(".cv-zoom span").innerText();
  await page.getByRole("button", { name: "Phóng to CV" }).click();
  await expect(page.locator(".cv-zoom span")).not.toHaveText(originalZoom);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (const width of [768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.locator(".tiptap")).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
  }
});

test("Vietnamese IME composition and recovery of an unsaved local draft", async ({
  page,
}) => {
  await openEditor(page);
  const name = page.locator('.tiptap [data-key="fullName"]');
  await name.fill("");
  await name.click();
  const browserInput = await page.context().newCDPSession(page);
  await browserInput.send("Input.imeSetComposition", {
    text: "Nguyễ",
    selectionStart: 5,
    selectionEnd: 5,
  });
  await browserInput.send("Input.insertText", { text: "Nguyễn Văn Thử" });
  await expect(name).toHaveText("Nguyễn Văn Thử");
  await browserInput.detach();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã lưu CV");

  await name.fill("Bản nháp tiếng Việt chưa lưu");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(sessionStorage).some(
          (key) =>
            key.startsWith("talentai:cv:") &&
            sessionStorage
              .getItem(key)
              ?.includes("Bản nháp tiếng Việt chưa lưu"),
        ),
      ),
    )
    .toBe(true);
  page.on("dialog", (dialog) => dialog.accept());
  await page.reload();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText(
    "khôi phục bản nháp",
  );
  await expect(name).toHaveText("Bản nháp tiếng Việt chưa lưu");
  await expect(page.getByRole("status")).toContainText("Có thay đổi chưa lưu");
});

test("insert and move sections at visible gaps, contextual placeholders, selected borders and contact visibility", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openEditor(page);
  let calls = 0;
  page.on("request", (request) => {
    if (/\/api\/bff\/cv-(documents|templates)/.test(request.url())) calls++;
  });
  await page.getByRole("button", { name: "Thêm mục", exact: true }).click();
  const palette = page
    .locator('aside button[draggable="true"]')
    .filter({ hasText: "Thông tin thêm" });
  const education = page.locator('.tiptap [data-section-kind="education"]');
  const drag = await page.evaluateHandle(() => new DataTransfer());
  await palette.dispatchEvent("dragstart", { dataTransfer: drag });
  await education.dispatchEvent("dragover", {
    dataTransfer: drag,
    clientX: (await education.boundingBox())!.x + 10,
    clientY: (await education.boundingBox())!.y + 1,
  });
  await expect(page.locator(".cv-drop-indicator")).toContainText(
    "Thông tin thêm",
  );
  const slot = (await page.locator(".cv-drop-slot").boundingBox())!;
  expect(slot.height).toBeGreaterThan(60);
  expect(slot.y + slot.height).toBeLessThanOrEqual(
    (await education.boundingBox())!.y + 1,
  );
  await page.screenshot({ path: info.outputPath("section-drop-gap.png") });
  for (const control of ["Thu nhỏ CV", "Phóng to CV"]) {
    for (let step = 0; step < 2; step++)
      await page.getByRole("button", { name: control, exact: true }).click();
    const target = (await education.boundingBox())!;
    await education.dispatchEvent("dragover", {
      dataTransfer: drag,
      clientX: target.x + 10,
      clientY: target.y + 1,
    });
    const scaledGap = (await page.locator(".cv-drop-slot").boundingBox())!;
    expect(scaledGap.y + scaledGap.height).toBeLessThanOrEqual(
      (await education.boundingBox())!.y + 1,
    );
  }
  await education.dispatchEvent("drop", { dataTransfer: drag });
  await expect(
    page.locator('.tiptap .cv-section [data-key="heading"]').nth(2),
  ).toHaveText("Thông tin thêm");
  const added = page.locator(".tiptap .cv-section").nth(2);
  await expect(added.locator("p.is-empty")).toHaveAttribute(
    "data-placeholder",
    "Điền thông tin thêm nếu có",
  );
  await added.locator('[data-key="desc"]').click();
  await expect(added).toHaveClass(/cv-active/);
  await expect(added.locator(".cv-item")).toHaveClass(/cv-active/);
  await expect(added.locator('[data-key="desc"]')).toHaveClass(/cv-active/);

  const move = await page.evaluateHandle(() => new DataTransfer());
  await added
    .getByRole("button", { name: "Kéo để di chuyển mục lớn", exact: true })
    .dispatchEvent("dragstart", { dataTransfer: move });
  const experience = page.locator('.tiptap [data-section-kind="experience"]');
  const bounds = (await experience.boundingBox())!;
  await experience.dispatchEvent("dragover", {
    dataTransfer: move,
    clientX: bounds.x + 10,
    clientY: bounds.y + bounds.height - 1,
  });
  await experience.dispatchEvent("drop", { dataTransfer: move });
  await expect(
    page.locator('.tiptap .cv-section [data-key="heading"]').nth(4),
  ).toHaveText("Thông tin thêm");
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(
    page.locator('.tiptap .cv-section [data-key="heading"]').nth(2),
  ).toHaveText("Thông tin thêm");

  const school = page.locator('.tiptap [data-section-kind="education"]');
  await school.getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(school.locator('[data-key="head"] p.is-empty')).toHaveAttribute(
    "data-placeholder",
    "Tên trường học",
  );
  await expect(
    school.locator('[data-key="subhead"] p.is-empty'),
  ).toHaveAttribute("data-placeholder", "Ngành học / Môn học");
  const newSchool = school.locator(".cv-item").last();
  await newSchool.locator('[data-key="head"]').fill("Trường mới kéo lên");
  const itemDrag = await page.evaluateHandle(() => new DataTransfer());
  await newSchool
    .getByRole("button", { name: "Kéo để di chuyển mục nhỏ", exact: true })
    .dispatchEvent("dragstart", { dataTransfer: itemDrag });
  const firstSchool = school.locator(".cv-item").first();
  await firstSchool.dispatchEvent("dragover", {
    dataTransfer: itemDrag,
    clientX: (await firstSchool.boundingBox())!.x + 10,
    clientY: (await firstSchool.boundingBox())!.y + 1,
  });
  await expect(page.locator(".cv-drop-indicator")).toBeVisible();
  const itemSlot = (await page.locator(".cv-drop-slot").boundingBox())!;
  expect(itemSlot.y + itemSlot.height).toBeLessThanOrEqual(
    (await firstSchool.boundingBox())!.y + 1,
  );
  await firstSchool.dispatchEvent("drop", { dataTransfer: itemDrag });
  await expect(school.locator('[data-key="head"]').first()).toHaveText(
    "Trường mới kéo lên",
  );

  const header = page.locator('.tiptap [data-section-kind="basics"]');
  await header.locator('[data-key="phone"]').click();
  await header.getByLabel("Tùy chỉnh thông tin cơ bản").click();
  await header
    .getByRole("checkbox", { name: "Số điện thoại", exact: true })
    .uncheck();
  await expect(header.locator('[data-key="phone"]')).toBeHidden();
  await header
    .getByRole("checkbox", { name: "Ngày sinh", exact: true })
    .uncheck();
  await header
    .getByRole("checkbox", { name: "Ngày sinh", exact: true })
    .check();
  await expect(
    header.locator('[data-key="dateOfBirth"] p.is-empty'),
  ).toHaveAttribute("data-placeholder", "DD/MM/YYYY");
  await header.getByLabel("Tùy chỉnh thông tin cơ bản").click();
  await page.getByRole("button", { name: "Xem trước CV" }).click();
  await expect(
    page.getByRole("dialog").locator('[data-key="phone"]'),
  ).toHaveCount(0);
  await expect(page.getByRole("dialog")).not.toContainText("Tên trường học");
  await page.keyboard.press("Escape");
  expect(calls).toBe(0);
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã lưu CV");
  await page.reload();
  await expect(page.locator('.tiptap [data-key="phone"]')).toBeHidden();
  await page.locator('.tiptap [data-key="email"]').click();
  await page.getByLabel("Tùy chỉnh thông tin cơ bản").click();
  await page
    .getByRole("checkbox", { name: "Số điện thoại", exact: true })
    .check();
  await expect(page.locator('.tiptap [data-key="phone"]')).toHaveText(
    "090 123 4567",
  );
  await page.getByLabel("Tùy chỉnh thông tin cơ bản").click();
  // Real mouse dragging and the click/touch alternative use the same gap command.
  await page.getByRole("button", { name: "Thêm mục", exact: true }).click();
  await palette.dragTo(page.locator(".tiptap .cv-section").nth(1), {
    targetPosition: { x: 20, y: 2 },
  });
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(8);
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(7);
  await palette.click();
  await expect(page.locator(".cv-insert-target")).toHaveCount(10);
  await page.keyboard.press("Escape");
  await expect(page.locator(".cv-insert-target")).toHaveCount(0);
  await palette.click();
  await page
    .getByRole("button", { name: "+ Chèn Thông tin thêm tại đây", exact: true })
    .nth(1)
    .click();
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(8);
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(7);
  await page.screenshot({
    path: info.outputPath("cv-editor-interactions.png"),
  });
});

test("basics is a unique sidebar section with localized labels and safe legacy loading", async ({
  page,
}) => {
  await openEditor(page);
  const basics = page.locator('.tiptap [data-section-kind="basics"]');
  await expect(basics).toHaveCount(1);
  await expect(
    page.locator('.tiptap .cv-header [data-key="phone"]'),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Thêm mục", exact: true }).click();
  const choices = page.locator('aside button[draggable="true"]');
  await expect(choices.filter({ hasText: "Thông tin cơ bản" })).toHaveCount(0);
  await expect(choices.filter({ hasText: "Học vấn" })).toHaveCount(0);
  const before = await page.locator(".tiptap").evaluate((element) => {
    const editor = (element as HTMLElement & { editor: Editor }).editor;
    const content = editor.getJSON() as CvNode;
    const blocks = content.content!.flatMap((node) =>
      node.type === "cvColumn" ? (node.content ?? []) : [node],
    );
    const duplicate = structuredClone(
      blocks.find((node) => node.attrs?.kind === "education")!,
    );
    function renew(node: CvNode) {
      if (node.attrs?.id) node.attrs.id = crypto.randomUUID();
      node.content?.forEach(renew);
    }
    renew(duplicate);
    const count = editor.state.doc.textContent.length;
    editor.commands.insertContentAt(
      editor.state.doc.firstChild!.nodeSize - 1,
      duplicate,
    );
    return {
      count,
      after: editor.state.doc.textContent.length,
      dropCursor: editor.extensionManager.extensions.some(
        (extension) => extension.name.toLowerCase() === "dropcursor",
      ),
    };
  });
  expect(before.after).toBe(before.count);
  expect(before.dropCursor).toBe(false);
  page.once("dialog", (dialog) => dialog.accept());
  await basics
    .getByRole("button", { name: "Xóa mục lớn", exact: true })
    .click();
  await expect(basics).toHaveCount(0);
  await choices.filter({ hasText: "Thông tin cơ bản" }).click();
  await page
    .getByRole("button", {
      name: "+ Chèn Thông tin cơ bản tại đây",
      exact: true,
    })
    .first()
    .click();
  await expect(basics).toHaveCount(1);
  await expect(choices.filter({ hasText: "Thông tin cơ bản" })).toHaveCount(0);
  await basics.locator('[data-key="phone"]').fill("0909999999");
  await page
    .getByRole("button", { name: "Thiết kế & Font", exact: true })
    .click();
  const languages = page
    .getByLabel("Ngôn ngữ tiêu đề mục lớn")
    .filter({ visible: true });
  for (const [locale, label] of [
    ["en", "Phone"],
    ["ja", "電話番号"],
    ["zh", "电话"],
    ["vi", "Số điện thoại"],
  ]) {
    await languages.selectOption(locale);
    await expect(basics.locator('[data-key="phone"]')).toHaveAttribute(
      "data-label",
      label,
    );
    await expect(basics.locator('[data-key="phone"]')).toHaveText("0909999999");
  }
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã lưu CV");

  const documentId = page.url().split("/").at(-1)!;
  const remote = await (
    await page.request.get(`/api/bff/cv-documents/${documentId}`)
  ).json();
  remote.content.content = documentBlocks(remote.content);
  const avatar = remote.content.content.find(
    (node: CvNode) => node.type === "cvAvatar",
  );
  remote.content.content = remote.content.content.filter(
    (node: CvNode) => node.type !== "cvAvatar",
  );
  remote.content.content[0].attrs.avatarAssetId =
    avatar?.attrs?.avatarAssetId ?? null;
  delete remote.content.attrs.layout;
  const sectionIndex = remote.content.content.findIndex(
    (node: { attrs?: { kind?: string } }) => node.attrs?.kind === "basics",
  );
  const legacySection = remote.content.content.splice(sectionIndex, 1)[0];
  remote.content.content[0].content.push(...legacySection.content[1].content);
  const csrf = await (await page.request.get("/api/bff/auth/csrf")).json();
  const saved = await page.request.put(`/api/bff/cv-documents/${documentId}`, {
    headers: { "X-CSRF-Token": csrf.csrfToken },
    data: {
      expectedVersion: remote.version,
      schemaVersion: 1,
      title: remote.title,
      content: remote.content,
    },
  });
  expect(saved.status()).toBe(200);
  await page.reload();
  await expect(basics).toHaveCount(1);
  await expect(basics.locator('[data-key="phone"]')).toHaveText("0909999999");
  await expect(
    page.locator('.tiptap .cv-header [data-key="phone"]'),
  ).toHaveCount(0);
});

test("layout overview resizes columns, moves blocks and persists in preview/PDF", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await openEditor(page);
  let calls = 0;
  page.on("request", (request) => {
    if (/\/api\/bff\/cv-(documents|templates)/.test(request.url())) calls++;
  });
  await page.getByRole("button", { name: "Bố cục CV", exact: true }).click();
  await expect(page.locator(".cv-editor-sidebar")).toContainText("Danh thiếp");
  await expect(page.locator(".cv-editor-sidebar")).toContainText(
    "Ảnh đại diện",
  );
  await page.getByRole("button", { name: "Hai cột", exact: true }).click();
  await expect(page.locator(".tiptap .cv-column")).toHaveCount(2);
  const width = page.getByRole("slider", { name: "Tỷ lệ độ rộng cột trái" });
  const divider = page.getByRole("separator", {
    name: "Điều chỉnh độ rộng cột",
  });
  const dividerBounds = (await divider.boundingBox())!;
  const mapBounds = (await page.locator(".cv-layout-map").boundingBox())!;
  await page.mouse.move(
    dividerBounds.x + dividerBounds.width / 2,
    dividerBounds.y + dividerBounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    mapBounds.x + mapBounds.width * 0.4,
    dividerBounds.y + dividerBounds.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect(width).toHaveValue("40");
  const leftMap = page.locator('.cv-layout-list[data-column="left"]');
  const rightMap = page.locator('.cv-layout-list[data-column="right"]');
  await leftMap.locator(".cv-layout-node").filter({ hasText: "Kỹ năng" }).dragTo(
    rightMap.locator(".cv-layout-node").filter({ hasText: "Học vấn" }),
  );
  await expect(
    page.locator('.tiptap [data-column="right"] [data-section-kind="skills"]'),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(
    page.locator('.tiptap [data-column="left"] [data-section-kind="skills"]'),
  ).toHaveCount(1);
  await width.focus();
  await width.press("Home");
  for (let index = 0; index < 17; index++) await width.press("ArrowRight");
  await expect(width).toHaveValue("42");
  const columns = page.locator(".tiptap .cv-column");
  expect((await columns.nth(0).boundingBox())!.x).toBeLessThan(
    (await columns.nth(1).boundingBox())!.x,
  );
  await page
    .getByRole("button", { name: "Chuyển Học vấn sang cột trái", exact: true })
    .click();
  await expect(
    page.locator(
      '.tiptap [data-column="left"] [data-section-kind="education"]',
    ),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(
    page.locator(
      '.tiptap [data-column="right"] [data-section-kind="education"]',
    ),
  ).toHaveCount(1);
  const experience = page.locator('.tiptap [data-section-kind="experience"]');
  const basics = page.locator('.tiptap [data-section-kind="basics"]');
  await pointerDrag(
    page,
    experience.getByRole("button", {
      name: "Kéo để di chuyển mục lớn",
      exact: true,
    }),
    basics,
    "bottom",
  );
  await expect(
    page.locator(
      '.tiptap [data-column="left"] [data-section-kind="experience"]',
    ),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Xem trước CV" }).click();
  await expect(
    page.getByRole("dialog").locator('[data-layout="two-column"]'),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  expect(calls).toBe(0);
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã lưu CV");
  await page.reload();
  await expect(
    page.locator('.cv-editor-paper[data-layout="two-column"]'),
  ).toHaveCount(1);
  await expect(
    page.locator(
      '.tiptap [data-column="left"] [data-section-kind="experience"]',
    ),
  ).toHaveCount(1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải PDF" }).click();
  const download = await downloadPromise;
  const path = info.outputPath("two-column-cv.pdf");
  await download.saveAs(path);
  expect((await readFile(path)).subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("button", { name: "Bố cục CV", exact: true }).click();
  await expect(
    page.getByRole("slider", { name: "Tỷ lệ độ rộng cột trái" }),
  ).toHaveValue("42");
  await page.screenshot({ path: info.outputPath("two-column-editor.png") });
});

test("holding real drag handles moves sections and items; photo editing opens on the CV", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await openEditor(page);
  const summary = page.locator('.tiptap [data-section-kind="summary"]');
  const education = page.locator('.tiptap [data-section-kind="education"]');
  await pointerDrag(
    page,
    summary.getByRole("button", {
      name: "Kéo để di chuyển mục lớn",
      exact: true,
    }),
    education,
    "bottom",
  );
  await expect(
    page.locator('.tiptap .cv-section [data-key="heading"]').nth(1),
  ).toHaveText("Học vấn");
  await education.getByRole("button", { name: "Thêm", exact: true }).click();
  const second = education.locator(".cv-item").last();
  await second.locator('[data-key="head"]').fill("Trường được kéo bằng chuột");
  await pointerDrag(
    page,
    second.getByRole("button", {
      name: "Kéo để di chuyển mục nhỏ",
      exact: true,
    }),
    education.locator(".cv-item").first(),
  );
  await expect(education.locator('[data-key="head"]').first()).toHaveText(
    "Trường được kéo bằng chuột",
  );
  await page
    .getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true })
    .click();
  const modal = page.getByRole("dialog");
  const image = await sharp({
    create: { width: 240, height: 300, channels: 3, background: "#6525C5" },
  })
    .png()
    .toBuffer();
  await modal.getByLabel("Chọn ảnh đại diện trong hộp thoại").setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: image,
  });
  await expect(modal.getByAltText("Ảnh xem trước trên CV")).toBeVisible();
  await expect(modal.locator('[data-ready="true"]')).toBeVisible();
  await expect(modal.getByRole("slider")).toHaveCount(2);
  await expect(page.locator('input[type="file"]')).toHaveCount(1);
  await expect(modal.getByText("Ảnh gốc", { exact: true })).toHaveCount(0);
  await modal.getByRole("slider", { name: "Thu phóng ảnh" }).focus();
  await modal
    .getByRole("slider", { name: "Thu phóng ảnh" })
    .press("ArrowRight");
  const cropper = modal.getByLabel("Kéo để căn ảnh đại diện");
  const bounds = (await cropper.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 8, bounds.y + bounds.height / 2 + 8, { steps: 6 });
  await page.mouse.up();
  await page.screenshot({ path: info.outputPath("avatar-editor-dialog.png") });
  await modal.getByRole("button", { name: "Hoàn tất", exact: true }).click();
  await expect(modal).toHaveCount(0);
  const appliedFrame = await readAvatarFrame(page);
  expect(appliedFrame.positionX).toBeLessThan(50);
  expect(appliedFrame.positionY).toBeLessThan(50);
  await expect(page.locator(".tiptap .cv-avatar-block img")).toBeVisible();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã lưu CV");
  await page.reload();
  await expect(page.locator(".tiptap .cv-avatar-block img")).toBeVisible();
  await expect(page.locator(".tiptap .cv-avatar-block img")).toHaveCSS(
    "transform",
    /1\.1/,
  );
  await page.getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true }).click();
  await expect(page.locator('.cv-avatar-crop-viewport[data-ready="true"]')).toBeVisible();
  await page.getByRole("dialog").getByRole("slider", { name: "Độ rộng ảnh" }).focus();
  await page.getByRole("dialog").getByRole("slider", { name: "Độ rộng ảnh" }).press("Home");
  await page.getByRole("dialog").getByRole("button", { name: "Hoàn tất", exact: true }).click();
  const restoredFrame = await readAvatarFrame(page);
  expect(restoredFrame.widthPercent).toBe(40);
  // Browser layout rounds viewport dimensions to subpixels during resizing.
  expect(Math.abs(restoredFrame.positionX - appliedFrame.positionX)).toBeLessThan(0.02);
  expect(Math.abs(restoredFrame.positionY - appliedFrame.positionY)).toBeLessThan(0.02);
  await page.locator(".tiptap .cv-avatar-block").hover();
  await page.getByRole("button", { name: "Xóa ảnh đại diện", exact: true }).click();
  await expect(page.locator(".tiptap .cv-avatar-block")).toHaveCount(0);
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Thêm mục", exact: true }).click();
  await page.locator(".cv-editor-sidebar").getByRole("button", { name: "Ảnh đại diện", exact: true }).click();
  await page.getByRole("button", { name: "+ Chèn Ảnh đại diện tại đây", exact: true }).first().click();
  await expect(page.locator(".tiptap .cv-avatar-block")).toHaveCount(1);
  await page.getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true }).click();
  await expect(page.locator('input[type="file"]')).toHaveCount(1);
  await page.keyboard.press("Escape");
});

test("one photo picker handles invalid files, wheel zoom, cancelled edits and upload retry", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await openEditor(page);
  let uploads = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/assets/avatar")) uploads++;
  });
  const original = await readAvatarFrame(page);
  await page.getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true }).click();
  const modal = page.getByRole("dialog");
  const input = modal.getByLabel("Chọn ảnh đại diện trong hộp thoại");
  const apply = modal.getByRole("button", { name: "Hoàn tất", exact: true });
  await expect(page.locator('input[type="file"]')).toHaveCount(1);
  await expect(apply).toBeDisabled();
  await input.setInputFiles({ name: "not-an-image.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(modal.getByRole("alert")).toContainText("JPEG, PNG hoặc WebP");
  await input.setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from("invalid image bytes") });
  await expect(modal.getByRole("alert")).toContainText("Không đọc được ảnh");
  await expect(apply).toBeDisabled();
  const image = await sharp(Buffer.from('<svg width="600" height="400" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="400" fill="#6525c5"/><rect x="300" width="300" height="400" fill="#f59e0b"/><circle cx="300" cy="200" r="80" fill="white"/></svg>')).png().toBuffer();
  const fileDrop = await page.evaluateHandle((bytes) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(bytes)], "crop-test.png", { type: "image/png" }));
    return transfer;
  }, [...image]);
  await modal.locator(".cv-avatar-upload-area").dispatchEvent("drop", { dataTransfer: fileDrop });
  await expect(page.locator('.cv-avatar-crop-viewport[data-ready="true"]')).toBeVisible();
  await expect(modal.getByRole("slider")).toHaveCount(2);
  const cropper = modal.getByLabel("Kéo để căn ảnh đại diện");
  await cropper.hover();
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => Number(await modal.getByRole("slider", { name: "Thu phóng ảnh" }).inputValue())).toBeGreaterThan(1);
  await cropper.focus();
  await cropper.press("ArrowRight");
  await page.screenshot({ path: info.outputPath("photo-crop-desktop.png") });
  await modal.getByRole("slider", { name: "Độ rộng ảnh" }).focus();
  await modal.getByRole("slider", { name: "Độ rộng ảnh" }).press("Home");
  await expect(modal.getByRole("slider", { name: "Độ rộng ảnh" })).toHaveValue("40");
  expect(uploads).toBe(0);
  await modal.getByRole("button", { name: "Đóng lại", exact: true }).click();
  expect(await readAvatarFrame(page)).toEqual(original);
  await expect(page.locator(".tiptap .cv-avatar-block img")).toHaveCount(0);

  await page.getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true }).click();
  await input.setInputFiles({ name: "crop-test.png", mimeType: "image/png", buffer: image });
  await page.route("**/assets/avatar", (route) => route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE", message: "Unavailable" } } }));
  await apply.click();
  await expect(modal.getByRole("alert")).toContainText("Không cập nhật được ảnh");
  await expect(modal.getByAltText("Ảnh xem trước trên CV")).toBeVisible();
  await expect(apply).toBeEnabled();
  expect(await readAvatarFrame(page)).toEqual(original);
  await page.unroute("**/assets/avatar");
  await apply.click();
  await expect(modal).toHaveCount(0);
  expect(uploads).toBe(2);
  await expect(page.locator(".tiptap .cv-avatar-block img")).toBeVisible();
});

test("mobile photo crop supports a round frame, touch dragging and pinch zoom", async ({ page }, info) => {
  await openEditor(page, 1);
  await page.setViewportSize({ width: 375, height: 950 });
  await page.getByRole("button", { name: "Cập nhật ảnh đại diện", exact: true }).click();
  const modal = page.getByRole("dialog");
  const image = await sharp({ create: { width: 600, height: 300, channels: 3, background: "#6525c5" } }).png().toBuffer();
  await modal.getByLabel("Chọn ảnh đại diện trong hộp thoại").setInputFiles({ name: "touch.png", mimeType: "image/png", buffer: image });
  await expect(modal.locator('.cv-avatar-crop-viewport[data-ready="true"][data-round="true"]')).toBeVisible();
  const cropper = modal.getByLabel("Kéo để căn ảnh đại diện");
  const bounds = (await cropper.boundingBox())!;
  expect(Math.abs(bounds.width - bounds.height)).toBeLessThan(1);
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const browserInput = await page.context().newCDPSession(page);
  await browserInput.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
  await browserInput.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 1, ...center }] });
  await browserInput.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ id: 1, x: center.x + 20, y: center.y }] });
  await browserInput.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await browserInput.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 1, x: center.x - 25, y: center.y }, { id: 2, x: center.x + 25, y: center.y }] });
  await browserInput.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ id: 1, x: center.x - 45, y: center.y }, { id: 2, x: center.x + 45, y: center.y }] });
  await browserInput.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(async () => Number(await modal.getByRole("slider", { name: "Thu phóng ảnh" }).inputValue())).toBeGreaterThan(1);
  expect(await modal.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("photo-crop-mobile.png") });
  await modal.getByRole("button", { name: "Hoàn tất", exact: true }).click();
  await expect(modal).toHaveCount(0);
  const frame = await readAvatarFrame(page);
  expect(frame.scale).toBeGreaterThan(1);
  expect(frame.positionX).toBeLessThan(50);
  await browserInput.detach();
});
