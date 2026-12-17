import { expect, test, type Page } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";
import { pdfCv, docxCv } from "../support/cv-files";
import { CV_DOCX_TYPE } from "@/lib/api/cv-schemas";

test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== "1", "Requires isolated auth and mock CV data.");
test.setTimeout(120_000);
let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { closeAuth = await startSubscriptionAuthServer({ role: "CANDIDATE", isolateAccounts: true }); });
test.afterAll(async () => { await closeAuth?.(); });
async function register(page: Page) {
    const response = await page.request.post("/api/bff/auth/register", { data: {
        email: `cv-update-${crypto.randomUUID()}@example.test`, password: "TalentAI2026!", fullName: "Ứng viên kiểm thử cập nhật CV", role: "candidate", acceptedPrivacyPolicy: true,
    } });
    expect(response.status()).toBe(201);
    return response.json();
}
async function seed(page: Page) {
    const session = await register(page);
    const response = await page.request.post("/api/bff/cvs", { headers: { "X-CSRF-Token": session.csrfToken },
        multipart: { file: { name: "original.pdf", mimeType: "application/pdf", buffer: pdfCv() } } });
    expect(response.status()).toBe(201);
    return { session, cv: await response.json() };
}

for (const width of [1280, 375]) test(`renames and replaces the same CV, refreshes its preview and persists after reload at ${width}px`, async ({ page }, info) => {
    const { cv } = await seed(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/candidate/cv");
    const list = page.getByRole("region", { name: "CV dùng để ứng tuyển", exact: true });
    const original = list.getByRole("article", { name: "original.pdf", exact: true });
    await original.getByRole("button", { name: /^Đổi tên CV:/ }).click();
    const rename = page.getByRole("dialog", { name: "Đổi tên CV", exact: true });
    const title = rename.getByLabel("Tên CV", { exact: true });
    await expect(title).toBeFocused();
    await title.fill("   "); await rename.getByRole("button", { name: "Lưu tên CV", exact: true }).click();
    await expect(rename.getByRole("alert")).toContainText("Vui lòng nhập tên CV.");
    await title.fill("Bản chưa lưu");
    await rename.getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(original.getByRole("heading")).toHaveText(cv.cvTitle);
    await expect(original.getByRole("button", { name: /^Đổi tên CV:/ })).toBeFocused();

    let releaseRename!: () => void, renames = 0;
    const renameGate = new Promise<void>(resolve => { releaseRename = resolve; });
    const metadataPath = "**/api/bff/cvs/" + cv.id;
    await page.route(metadataPath, async route => { if (route.request().method() === "PUT") { renames++; await renameGate; } await route.continue(); });
    await original.getByRole("button", { name: /^Đổi tên CV:/ }).click();
    const newTitle = `CV React TypeScript ${width}`;
    await title.fill(`  ${newTitle}  `);
    await rename.screenshot({ path: info.outputPath(`rename-${width}.png`) });
    await rename.getByRole("button", { name: "Lưu tên CV", exact: true }).click();
    await expect.poll(() => renames).toBe(1);
    await expect(title).toBeDisabled();
    // The modal makes the background inert; inspect its DOM without querying the accessibility tree.
    await expect(page.locator('article[aria-label="original.pdf"] h3')).toHaveText(cv.cvTitle);
    await page.keyboard.press("Escape"); await expect(rename).toBeVisible();
    releaseRename();
    await expect(rename).toHaveCount(0); await expect(original.getByRole("heading")).toHaveText(newTitle);
    await page.unroute(metadataPath);

    await original.getByRole("button", { name: "Chi tiết", exact: true }).click();
    const download = page.getByRole("dialog", { name: "Chi tiết CV", exact: true }).getByRole("link", { name: "Tải CV", exact: true });
    await expect(download).toHaveAttribute("href", /^blob:/);
    expect(await download.evaluate(async link => Array.from(new Uint8Array(await (await fetch((link as HTMLAnchorElement).href)).arrayBuffer())))).toEqual(Array.from(pdfCv()));
    await page.getByRole("dialog", { name: "Chi tiết CV", exact: true }).getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    await original.getByRole("button", { name: "Thay file", exact: true }).click();
    const replace = page.getByRole("dialog", { name: "Thay file", exact: true });
    const file = replace.getByLabel("Chọn file CV mới", { exact: true });
    const chooser = page.waitForEvent("filechooser");
    await file.click();
    await (await chooser).setFiles([]);
    await replace.screenshot({ path: info.outputPath(`replace-empty-${width}.png`) });
    await replace.getByRole("button", { name: "Xác nhận thay file", exact: true }).click();
    await expect(replace.getByRole("alert")).toContainText("Vui lòng chọn file CV mới.");
    await file.setInputFiles({ name: "bad.exe", mimeType: "application/octet-stream", buffer: Buffer.from("invalid") });
    await expect(replace.getByRole("alert")).toContainText("Vui lòng chọn tệp PDF hoặc DOCX hợp lệ.");
    const newBytes = docxCv();
    await file.setInputFiles({ name: "replacement.docx", mimeType: CV_DOCX_TYPE, buffer: newBytes });
    let releaseFile!: () => void, replacements = 0;
    const fileGate = new Promise<void>(resolve => { releaseFile = resolve; });
    const filePath = "**/api/bff/cvs/" + cv.id + "/file";
    await page.route(filePath, async route => { if (route.request().method() === "PUT") { replacements++; await fileGate; } await route.continue(); });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await replace.screenshot({ path: info.outputPath(`replace-${width}.png`) });
    await replace.getByRole("button", { name: "Xác nhận thay file", exact: true }).click();
    await expect.poll(() => replacements).toBe(1);
    await expect(file).toBeDisabled(); await expect(replace.getByRole("button", { name: "Hủy", exact: true })).toBeDisabled();
    await expect(page.locator('article[aria-label="original.pdf"]')).toBeVisible();
    releaseFile(); await expect(replace).toHaveCount(0); await page.unroute(filePath);
    const updated = list.getByRole("article", { name: "replacement.docx", exact: true });
    await expect(updated.getByRole("heading")).toHaveText(newTitle);
    await expect(updated.getByRole("button", { name: "Mặc định", exact: true })).toBeDisabled();
    const stored = await (await page.request.get("/api/bff/cvs")).json();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ id: cv.id, cvId: cv.cvId, cvTitle: newTitle, version: cv.version, isDefault: cv.isDefault, createdAt: cv.createdAt, contentType: CV_DOCX_TYPE });
    await updated.getByRole("button", { name: "Chi tiết", exact: true }).click();
    await expect(download).toHaveAttribute("href", /^blob:/);
    expect(await download.evaluate(async link => Array.from(new Uint8Array(await (await fetch((link as HTMLAnchorElement).href)).arrayBuffer())))).toEqual(Array.from(newBytes));
    await page.getByRole("dialog", { name: "Chi tiết CV", exact: true }).getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    await page.reload(); await expect(updated.getByRole("heading")).toHaveText(newTitle);
    await list.screenshot({ path: info.outputPath(`updated-card-${width}.png`) });
});

test("keeps input on API failures, retries only by user action and isolates CV ownership", async ({ page, browser }) => {
    const { cv } = await seed(page);
    await page.goto("/candidate/cv");
    const card = page.getByRole("article", { name: "original.pdf", exact: true });
    const metadataPath = "**/api/bff/cvs/" + cv.id;
    let writes = 0;
    await page.route(metadataPath, route => {
        if (route.request().method() !== "PUT") return route.continue();
        writes++; return route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE", message: "PRIVATE" } } });
    });
    await card.getByRole("button", { name: /^Đổi tên CV:/ }).click();
    const rename = page.getByRole("dialog", { name: "Đổi tên CV", exact: true });
    await rename.getByLabel("Tên CV", { exact: true }).fill("CV được giữ khi lỗi");
    await rename.getByRole("button", { name: "Lưu tên CV", exact: true }).click();
    await expect(rename.getByRole("alert")).toContainText("Chưa xác nhận được thay đổi.");
    await expect(rename.getByLabel("Tên CV", { exact: true })).toHaveValue("CV được giữ khi lỗi"); expect(writes).toBe(1);
    await page.unroute(metadataPath); await rename.getByRole("button", { name: "Lưu tên CV", exact: true }).click();
    await expect(rename).toHaveCount(0);
    await card.getByRole("button", { name: "Thay file", exact: true }).click();
    const replace = page.getByRole("dialog", { name: "Thay file", exact: true });
    const filePath = "**/api/bff/cvs/" + cv.id + "/file";
    await replace.getByLabel("Chọn file CV mới", { exact: true }).setInputFiles({ name: "invalid.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
    await replace.getByRole("button", { name: "Xác nhận thay file", exact: true }).click();
    await expect(replace.getByRole("alert")).toContainText("Tệp CV không hợp lệ.");
    await page.route(filePath, route => route.request().method() === "PUT"
        ? route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } }) : route.continue());
    await replace.getByLabel("Chọn file CV mới", { exact: true }).setInputFiles({ name: "valid.pdf", mimeType: "application/pdf", buffer: pdfCv() });
    await replace.getByRole("button", { name: "Xác nhận thay file", exact: true }).click();
    await expect(replace.getByRole("alert")).toContainText("Chưa xác nhận được thay đổi.");
    await expect(replace.getByRole("status")).toHaveText("valid.pdf");
    await page.unroute(filePath); await replace.getByRole("button", { name: "Xác nhận thay file", exact: true }).click();
    await expect(replace).toHaveCount(0);
    const otherContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
        const other = await otherContext.newPage(); const session = await register(other);
        expect((await other.request.put(`/api/bff/cvs/${cv.id}`, { data: { title: "Not owned" }, headers: { "X-CSRF-Token": session.csrfToken } })).status()).toBe(404);
        expect((await other.request.put(`/api/bff/cvs/${cv.id}/file`, { multipart: { file: { name: "other.pdf", mimeType: "application/pdf", buffer: pdfCv() } }, headers: { "X-CSRF-Token": session.csrfToken } })).status()).toBe(404);
    } finally { await otherContext.close(); }
});
