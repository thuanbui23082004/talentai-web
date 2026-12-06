import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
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
async function openEditor(page: Page) {
  await page.goto("/jobs", { waitUntil: "domcontentloaded" });
  const response = await page.request.post("/api/bff/auth/register", {
    data: {
      email: "cv-editor@example.test",
      password: "TalentAI123!",
      fullName: "Ứng viên CV Editor",
      role: "candidate",
      acceptedPrivacyPolicy: true,
    },
  });
  expect(response.status()).toBe(201);
  await page.goto("/candidate/cv", { waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: /Dùng mẫu/ })
    .nth(4)
    .click();
  await expect(page).toHaveURL(/\/cv\/editor\/[a-f0-9]{24}$/, {
    timeout: 60_000,
  });
  await expect(page.locator(".tiptap")).toBeVisible({ timeout: 60_000 });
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
  const section = page.locator(".tiptap .cv-section").nth(1);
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
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator(".cv-editor-message")).toContainText("Đã lưu CV");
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
  await page
    .locator('aside input[type="file"]')
    .setInputFiles({ name: "avatar.png", mimeType: "image/png", buffer: png });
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
  await expect(page.locator(".cv-editor-message")).toContainText(
    "Chưa xác định",
  );
  await page.unroute("**/api/bff/cv-documents/*");
  await page.getByRole("button", { name: "Kiểm tra trạng thái lưu" }).click();
  await expect(page.locator(".cv-editor-message")).toContainText("Đã xác nhận");
  await expect(name).toHaveText("Nội dung gõ thêm trong lúc lưu");
  await expect(page.getByRole("status")).toContainText("Có thay đổi chưa lưu");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator(".cv-editor-message")).toContainText("Đã lưu CV");
});
test("two tabs keep local content on conflict and allow saving a new document", async ({
  page,
}) => {
  await openEditor(page);
  const other = await page.context().newPage();
  await other.goto(page.url());
  await expect(other.locator(".tiptap")).toBeVisible();
  await page.locator('.tiptap [data-key="fullName"]').fill("Bản của tab A");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator(".cv-editor-message")).toContainText("Đã lưu CV");
  await other.locator('.tiptap [data-key="fullName"]').fill("Bản của tab B");
  await other.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(other.locator(".cv-editor-message")).toContainText("tab khác");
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
  await expect(page.locator(".cv-editor-message")).toContainText("Đã lưu CV");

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
  await expect(page.locator(".cv-editor-message")).toContainText(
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
  const education = page.locator(".tiptap .cv-section").nth(1);
  const drag = await page.evaluateHandle(() => new DataTransfer());
  await palette.dispatchEvent("dragstart", { dataTransfer: drag });
  await education.dispatchEvent("dragover", {
    dataTransfer: drag,
    clientY: (await education.boundingBox())!.y + 1,
  });
  await expect(page.locator(".cv-drop-indicator")).toContainText(
    "Thông tin thêm",
  );
  await education.dispatchEvent("drop", { dataTransfer: drag });
  await expect(
    page.locator('.tiptap .cv-section [data-key="heading"]').nth(1),
  ).toHaveText("Thông tin thêm");
  const added = page.locator(".tiptap .cv-section").nth(1);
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
  const experience = page.locator(".tiptap .cv-section").nth(3);
  const bounds = (await experience.boundingBox())!;
  await experience.dispatchEvent("dragover", {
    dataTransfer: move,
    clientY: bounds.y + bounds.height - 1,
  });
  await experience.dispatchEvent("drop", { dataTransfer: move });
  await expect(
    page.locator('.tiptap .cv-section [data-key="heading"]').nth(3),
  ).toHaveText("Thông tin thêm");
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(
    page.locator('.tiptap .cv-section [data-key="heading"]').nth(1),
  ).toHaveText("Thông tin thêm");

  const school = page.locator(".tiptap .cv-section").nth(2);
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
    clientY: (await firstSchool.boundingBox())!.y + 1,
  });
  await expect(page.locator(".cv-drop-indicator")).toBeVisible();
  await firstSchool.dispatchEvent("drop", { dataTransfer: itemDrag });
  await expect(school.locator('[data-key="head"]').first()).toHaveText(
    "Trường mới kéo lên",
  );

  const header = page.locator(".tiptap .cv-header");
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
  await expect(page.locator(".cv-editor-message")).toContainText("Đã lưu CV");
  await page.reload();
  await expect(page.locator('.tiptap [data-key="phone"]')).toBeHidden();
  await page.locator('.tiptap [data-key="fullName"]').click();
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
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(7);
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(6);
  await palette.click();
  await expect(page.locator(".cv-insert-target")).toHaveCount(7);
  await page.keyboard.press("Escape");
  await expect(page.locator(".cv-insert-target")).toHaveCount(0);
  await palette.click();
  await page
    .getByRole("button", { name: "+ Chèn Thông tin thêm tại đây", exact: true })
    .nth(1)
    .click();
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(7);
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  await expect(page.locator(".tiptap .cv-section")).toHaveCount(6);
  await page.screenshot({
    path: info.outputPath("cv-editor-interactions.png"),
  });
});
