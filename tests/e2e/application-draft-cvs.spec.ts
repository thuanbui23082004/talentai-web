import { expect, test, type Page } from "@playwright/test";
import type { components } from "@/lib/api/generated/schema";
import { pdfCv } from "../support/cv-files";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { closeAuth = await startSubscriptionAuthServer({ role: "CANDIDATE", isolateAccounts: true }); });
test.afterAll(async () => { await closeAuth?.(); });
test.setTimeout(120_000);

async function prepare(page: Page, withDraft = true, secondCv = false) {
    const registered = await page.request.post("/api/bff/auth/register", { data: {
        email: `apply-draft-${crypto.randomUUID()}@example.test`, password: "TalentAI123!",
        fullName: "Ứng viên CV từ mẫu", role: "candidate", acceptedPrivacyPolicy: true,
    } });
    expect(registered.status()).toBe(201);
    const { csrfToken } = await registered.json();
    const headers = { "X-CSRF-Token": csrfToken };
    let draft: components["schemas"]["CvEditorDocument"] | undefined;
    if (withDraft) {
        const created = await page.request.post("/api/bff/cv-documents", { headers, data: {
            clientRequestId: crypto.randomUUID(), title: "CV Frontend từ mẫu",
            source: { kind: "template", templateId: "modern-5", locale: "vi" },
        } });
        expect(created.status()).toBe(201);
        draft = await created.json();
    }
    const uploaded = await page.request.post("/api/bff/cvs", { headers, multipart: {
        file: { name: "CV-cu.pdf", mimeType: "application/pdf", buffer: pdfCv() },
    } });
    expect(uploaded.status()).toBe(201);
    const cv: components["schemas"]["UploadedCv"] = await uploaded.json();
    if (secondCv) {
        const extra = await page.request.post("/api/bff/cvs", { headers, multipart: {
            file: { name: "CV-moi.pdf", mimeType: "application/pdf", buffer: pdfCv() },
        } });
        expect(extra.status()).toBe(201);
    }
    const jobs = await (await page.request.get("/api/bff/jobs?pageSize=1")).json();
    const job = jobs.items[0];
    await page.goto(`/jobs/${job.id}`);
    await page.getByRole("button", { name: "Ứng tuyển ngay", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Ứng tuyển", exact: true });
    const drafts = dialog.getByRole("region", { name: "CV đang chỉnh sửa từ mẫu", exact: true });
    return { dialog, drafts, draft, cv, job, headers };
}

test("previews another CV without changing the application", async ({ page }) => {
    const { dialog } = await prepare(page, false, true);
    const original = dialog.getByRole("radio", { name: /CV-cu/ });
    await original.check();
    const letter = dialog.getByLabel("Thư giới thiệu", { exact: true });
    await letter.fill("Nội dung cần giữ lại");
    await dialog.getByRole("button", { name: /Xem trước CV CV-moi/ }).click();
    const preview = page.getByRole("dialog", { name: "Chi tiết CV", exact: true });
    await expect(preview.locator('iframe[title*="CV-moi"]')).toBeVisible();
    await preview.getByRole("button", { name: "Đóng hộp thoại" }).click();
    await expect(preview).toHaveCount(0);
    await expect(original).toBeChecked();
    await expect(letter).toHaveValue("Nội dung cần giữ lại");
});

test("publishes a saved draft in the application dialog, selects its PDF, and submits that CV", async ({ page }, info) => {
    const { dialog, drafts, draft, cv, job } = await prepare(page);
    const oldCv = dialog.getByRole("radio", { name: /CV-cu/ });
    await expect(oldCv).toBeChecked();
    const card = drafts.getByRole("article", { name: draft!.title, exact: true });
    const add = card.getByRole("button", { name: "Thêm vào CV để ứng tuyển", exact: true });
    await dialog.getByLabel("Thư giới thiệu", { exact: true }).fill("Thư giới thiệu giữ nguyên khi thêm CV.");
    let exports = 0;
    let uploads = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(`**/cv-documents/${draft!.id}/export-pdf`, async route => { exports++; await gate; await route.continue(); });
    page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname === "/api/bff/cvs") uploads++; });
    await add.click();
    await expect(add).toBeDisabled();
    await expect(drafts.getByRole("status")).toContainText("Đang tạo và lưu CV ứng tuyển");
    await expect(dialog.getByRole("button", { name: "Nộp hồ sơ ứng tuyển", exact: true })).toBeDisabled();
    await expect(dialog.getByLabel("Tệp CV", { exact: true })).toBeDisabled();
    await add.dispatchEvent("click");
    release();
    const newCv = dialog.getByRole("radio", { name: /CV[_ ]Frontend[_ ]từ[_ ]mẫu/ });
    await expect(newCv).toBeChecked({ timeout: 60_000 });
    await expect(newCv).toBeInViewport();
    await expect(newCv).toBeFocused();
    await expect(card.getByRole("button", { name: "Đã thêm", exact: true })).toBeDisabled();
    await expect(dialog.getByLabel("Thư giới thiệu", { exact: true })).toHaveValue("Thư giới thiệu giữ nguyên khi thêm CV.");
    expect(exports).toBe(1);
    expect(uploads).toBe(1);
    const saved: components["schemas"]["UploadedCv"][] = await (await page.request.get("/api/bff/cvs")).json();
    expect(saved).toHaveLength(2);
    const published = saved.find(item => item.id !== cv.id)!;
    expect(published.contentType).toBe("application/pdf");
    expect(published.id).not.toBe(draft!.id);
    expect((await page.request.get(`/api/bff/cv-documents/${draft!.id}`)).status()).toBe(200);
    for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 960 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await drafts.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath(`application-drafts-${width}.png`) });
        await newCv.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath(`application-drafts-selected-${width}.png`) });
    }
    await page.keyboard.press("Escape");
    await page.reload();
    await page.getByRole("button", { name: "Ứng tuyển ngay", exact: true }).click();
    await expect(newCv).toBeVisible();
    await newCv.check();
    const result = page.waitForResponse(response => response.url().endsWith("/api/bff/applications") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Nộp hồ sơ ứng tuyển", exact: true }).click();
    const submitted = await result;
    expect(submitted.status()).toBe(201);
    expect(submitted.request().postDataJSON()).toMatchObject({ jobId: job.id, resumeId: published.id });
    await expect(dialog).toBeHidden();
});

test("export and upload failures keep the selected CV and draft, then allow retry", async ({ page }) => {
    const { dialog, drafts, draft } = await prepare(page);
    const add = drafts.getByRole("button", { name: "Thêm vào CV để ứng tuyển", exact: true });
    const oldCv = dialog.getByRole("radio", { name: /CV-cu/ });
    const error = drafts.getByRole("alert");
    let uploads = 0;
    page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname === "/api/bff/cvs") uploads++; });
    await page.route(`**/cv-documents/${draft!.id}/export-pdf`, route => route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } }));
    await add.click();
    await expect(error).toBeVisible();
    expect(uploads).toBe(0);
    await expect(oldCv).toBeChecked();
    await page.unroute(`**/cv-documents/${draft!.id}/export-pdf`);
    await page.route("**/api/bff/cvs", route => route.request().method() === "POST"
        ? route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } }) : route.continue());
    await add.click();
    await expect(error).toContainText("Chưa xác nhận được CV đã lưu");
    await expect(oldCv).toBeChecked();
    await expect(dialog.getByRole("radio")).toHaveCount(2);
    await expect(drafts.getByRole("article", { name: draft!.title, exact: true })).toBeVisible();
    await page.unroute("**/api/bff/cvs");
    await add.click();
    await expect(dialog.getByRole("radio", { name: /CV[_ ]Frontend[_ ]từ[_ ]mẫu/ })).toBeChecked({ timeout: 60_000 });
    await expect(error).toHaveCount(0);
    expect(uploads).toBe(2);
});

test("drafts have loading, error, retry and empty states without blocking existing CVs", async ({ page }) => {
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/bff/cv-documents?*", async route => {
        await gate;
        await route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } });
    });
    const { dialog, drafts } = await prepare(page, false);
    await expect(drafts.getByRole("status")).toContainText("Đang tải CV đang chỉnh sửa từ mẫu");
    await expect(dialog.getByRole("radio", { name: /CV-cu/ })).toBeChecked();
    release();
    await expect(drafts.getByRole("alert")).toContainText("Không tải được CV đang chỉnh sửa từ mẫu");
    await page.unroute("**/api/bff/cv-documents?*");
    await drafts.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(drafts.getByText("Bạn chưa có CV đang chỉnh sửa từ mẫu.", { exact: false })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Nộp hồ sơ ứng tuyển", exact: true })).toBeEnabled();
});
