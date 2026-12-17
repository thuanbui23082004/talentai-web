import { expect, test, type Page } from "@playwright/test";
import { CV_DOCX_TYPE } from "@/lib/api/cv-schemas";
import { docxCv, pdfCv } from "../support/cv-files";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
    if (process.env.SUBSCRIPTION_E2E_AUTH_STUB === "1") closeAuth = await startSubscriptionAuthServer({ role: "CANDIDATE", isolateAccounts: true });
});
test.afterAll(async () => { await closeAuth?.(); });

async function register(page: Page) {
    const response = await page.request.post("/api/bff/auth/register", { data: { email: `cv-flow-${crypto.randomUUID()}@example.com`, password: "TalentAI123!", fullName: "Ứng viên kiểm thử CV", role: "candidate", acceptedPrivacyPolicy: true } });
    expect(response.status()).toBe(201);
    return response.json();
}

test("uploads PDF/DOCX, reads details, changes default and deletes with account isolation", async ({ page, browser }, testInfo) => {
    test.setTimeout(120000);
    expect((await page.request.get("/api/bff/cvs")).status()).toBe(401);
    await register(page);
    await page.goto("/candidate/cv");
    const list = page.getByRole("region", { name: "CV dùng để ứng tuyển", exact: true });
    await expect(list.getByText("Bạn chưa có CV nào", { exact: true })).toBeVisible();
    const input = page.getByLabel("Chọn tệp CV", { exact: true });
    const uploadBox = page.getByRole("region", { name: "Tải lên CV có sẵn", exact: true });
    const chooser = page.waitForEvent("filechooser");
    await list.getByRole("button", { name: "Tải CV lên", exact: true }).click();
    await (await chooser).setFiles([]);
    await input.setInputFiles({ name: "bad.exe", mimeType: "application/octet-stream", buffer: Buffer.from("invalid") });
    await expect(page.locator(".ui-toast").getByText("Vui lòng chọn tệp PDF hoặc DOCX hợp lệ.", { exact: true })).toBeVisible();
    await page.route("**/api/bff/cvs", route => route.request().method() === "POST" ? route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } }) : route.continue());
    await input.setInputFiles({ name: "resume-first.pdf", mimeType: "application/pdf", buffer: pdfCv() });
    const failedUpload = page.locator(".ui-toast:not([data-ending-style])").filter({ hasText: "resume-first.pdf" });
    await expect(failedUpload).toContainText("Dịch vụ chưa sẵn sàng");
    await page.unroute("**/api/bff/cvs");
    await failedUpload.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(page.locator(".ui-toast").getByText("Đã tải CV lên tài khoản.", { exact: true })).toBeVisible({ timeout: 45000 });
    const firstCard = list.getByRole("article", { name: "resume-first.pdf", exact: true });
    await expect(firstCard.getByRole("button", { name: "Mặc định", exact: true })).toBeDisabled();
    let releaseUpload: () => void = () => {};
    const uploadGate = new Promise<void>(resolve => { releaseUpload = resolve; });
    await page.route("**/api/bff/cvs", async route => {
        if (route.request().method() === "POST") await uploadGate;
        await route.continue();
    });
    const transfer = await page.evaluateHandle(({ content, type }) => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array(content)], "resume-second.docx", { type }));
        return data;
    }, { content: Array.from(docxCv()), type: CV_DOCX_TYPE });
    await uploadBox.dispatchEvent("dragenter", { dataTransfer: transfer });
    await expect(uploadBox.getByText("Thả file vào đây để tải lên", { exact: true })).toBeVisible();
    const uploadHeight = (await uploadBox.boundingBox())!.height;
    await uploadBox.dispatchEvent("drop", { dataTransfer: transfer });
    await expect(page.locator('.ui-toast[data-type="loading"]')).toContainText("Đang tải CV lên");
    expect((await uploadBox.boundingBox())!.height).toBe(uploadHeight);
    await expect(input).toBeDisabled();
    await expect(list.getByRole("button", { name: "Tải CV lên", exact: true })).toBeDisabled();
    releaseUpload();
    const secondCard = list.getByRole("article", { name: "resume-second.docx", exact: true });
    await expect(secondCard).toBeVisible({ timeout: 45000 });
    await expect(page.locator('.ui-toast[data-type="loading"]:not([data-ending])')).toHaveCount(0);
    await page.unroute("**/api/bff/cvs");
    await transfer.dispose();
    await expect(list.getByRole("article")).toHaveCount(2);
    await expect(list.getByRole("article").first()).toHaveAttribute("aria-label", "resume-first.pdf");
    const search = list.getByRole("searchbox", { name: "Tìm theo tên CV hoặc tệp", exact: true });
    await search.fill("  SECOND.DOCX  ");
    await expect(list.getByRole("article")).toHaveCount(1);
    await expect(secondCard).toBeVisible();
    await search.fill("missing-cv");
    await expect(list.getByText("Không tìm thấy CV phù hợp", { exact: true })).toBeVisible();
    await search.fill("");
    await expect(list.getByRole("article")).toHaveCount(2);
    const items = await (await page.request.get("/api/bff/cvs")).json();
    const first = items.find((cv: { fileName: string }) => cv.fileName === "resume-first.pdf");
    const second = items.find((cv: { fileName: string }) => cv.fileName === "resume-second.docx");
    expect(first.isDefault).toBe(true); expect(second.isDefault).toBe(false);

    await page.route(`**/api/bff/cvs/${first.id}`, route => route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } }));
    await firstCard.getByRole("button", { name: "Chi tiết", exact: true }).click();
    const detail = page.getByRole("dialog", { name: "Chi tiết CV", exact: true });
    await expect(detail.getByText("Không tải được chi tiết CV", { exact: true })).toBeVisible();
    await page.unroute(`**/api/bff/cvs/${first.id}`);
    await detail.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(detail.getByText("resume-first.pdf", { exact: false })).toBeVisible();
    await expect(detail.getByRole("link", { name: "Tải CV", exact: true })).toHaveAttribute("download", "resume-first.pdf");
    const preview = detail.locator("iframe");
    await expect(preview).toBeVisible();
    await expect.poll(() => preview.evaluate(frame => frame.clientHeight / window.innerHeight)).toBeGreaterThan(0.7);
    await detail.getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    await secondCard.getByRole("button", { name: "Đặt mặc định", exact: true }).click();
    await expect(page.locator(".ui-toast").getByText("Đã đặt CV mặc định.", { exact: true })).toBeVisible();
    await page.reload();
    await expect(secondCard.getByRole("button", { name: "Mặc định", exact: true })).toBeDisabled();
    await expect(list.getByRole("article").first()).toHaveAttribute("aria-label", "resume-second.docx");
    expect((await (await page.request.get("/api/bff/cvs")).json()).filter((cv: { isDefault: boolean }) => cv.isDefault).map((cv: { id: string }) => cv.id)).toEqual([second.id]);

    const other = await browser.newContext({ baseURL: "http://127.0.0.1:3100" });
    try {
        const response = await other.request.post("/api/bff/auth/register", { data: { email: `cv-other-${crypto.randomUUID()}@example.com`, password: "TalentAI123!", fullName: "Ứng viên khác", role: "candidate", acceptedPrivacyPolicy: true } });
        expect(response.status()).toBe(201);
        const csrf = (await response.json()).csrfToken;
        expect(await (await other.request.get("/api/bff/cvs")).json()).toEqual([]);
        expect((await other.request.get(`/api/bff/cvs/${first.id}`)).status()).toBe(404);
        expect((await other.request.patch(`/api/bff/cvs/${first.id}/default`, { headers: { "X-CSRF-Token": csrf } })).status()).toBe(404);
        expect((await other.request.delete(`/api/bff/cvs/${first.id}`, { headers: { "X-CSRF-Token": csrf } })).status()).toBe(404);
        if (first.fileUrl.startsWith("/api/mock-media/")) expect((await other.request.get(first.fileUrl)).status()).toBe(404);
    } finally { await other.close(); }

    for (const width of [1280, 1024, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: testInfo.outputPath(`uploaded-cvs-${width}.png`), fullPage: true });
        await secondCard.getByRole("button", { name: "Chi tiết", exact: true }).click();
        await expect(detail.getByText("resume-second.docx", { exact: false })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`cv-detail-${width}.png`) });
        await detail.getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    }
    if (process.env.PROFILE_REAL_E2E === "1") {
        const token = (await page.context().cookies()).find(cookie => cookie.name === "access_token")!.value;
        const native = await page.request.get("http://localhost:3002/api/v1/cvs", { headers: { Authorization: `Bearer ${token}` } });
        expect(native.status()).toBe(200);
        expect((await native.json()).data.items.find((cv: { id: string }) => cv.id === second.id)).toMatchObject({ isDefault: true, fileName: second.fileName, fileUrl: second.fileUrl });
    } else expect((await page.request.get(first.fileUrl)).status()).toBe(200);

    await secondCard.getByRole("button", { name: "Xóa resume-second.docx", exact: true }).click();
    const confirmation = page.getByRole("dialog", { name: "Xóa CV?", exact: true });
    await page.route("**/api/bff/cvs/*", route => route.request().method() === "DELETE" ? route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } }) : route.continue());
    await confirmation.getByRole("button", { name: "Xóa CV", exact: true }).click();
    await expect(page.locator(".ui-toast").getByText("Chưa thể xóa CV", { exact: true })).toBeVisible();
    await page.unroute("**/api/bff/cvs/*");
    await confirmation.getByRole("button", { name: "Xóa CV", exact: true }).click();
    await expect(confirmation).toBeHidden({ timeout: 45000 });
    await expect(firstCard.getByRole("button", { name: "Mặc định", exact: true })).toBeDisabled();
    await firstCard.getByRole("button", { name: "Xóa resume-first.pdf", exact: true }).click();
    await confirmation.getByRole("button", { name: "Xóa CV", exact: true }).click();
    await expect(confirmation).toBeHidden({ timeout: 45000 });
    await expect(list.getByText("Bạn chưa có CV nào", { exact: true })).toBeVisible();
});

test("CV list loading errors offer retry", async ({ page }) => {
    await register(page);
    await page.route("**/api/bff/cvs", route => route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } }));
    await page.goto("/candidate/cv");
    const list = page.getByRole("region", { name: "CV dùng để ứng tuyển", exact: true });
    await expect(list.getByText("Không tải được danh sách CV", { exact: true })).toBeVisible();
    await page.unroute("**/api/bff/cvs");
    await list.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(list.getByText("Bạn chưa có CV nào", { exact: true })).toBeVisible();
});

test("the default CV comes before pagination and changing it returns to the first page", async ({ page }, info) => {
    test.setTimeout(120_000);
    const { csrfToken } = await register(page);
    for (const name of ["default-original.pdf", "resume-middle.pdf", "resume-latest.pdf"]) {
        const uploaded = await page.request.post("/api/bff/cvs", {
            headers: { "X-CSRF-Token": csrfToken },
            multipart: { file: { name, mimeType: "application/pdf", buffer: pdfCv() } },
        });
        expect(uploaded.status()).toBe(201);
    }
    await page.goto("/candidate/cv");
    const list = page.getByRole("region", { name: "CV dùng để ứng tuyển", exact: true });
    await expect(list.getByRole("article")).toHaveCount(2);
    await expect(list.getByRole("article").first()).toHaveAttribute("aria-label", "default-original.pdf");
    const pagination = list.getByRole("navigation", { name: "Phân trang", exact: true });
    await pagination.getByRole("button", { name: "Trang 2", exact: true }).click();
    await expect(list.getByRole("article")).toHaveCount(1);
    const newDefaultName = await list.getByRole("article").first().getAttribute("aria-label");
    await list.getByRole("button", { name: "Đặt mặc định", exact: true }).click();
    await expect(pagination.getByRole("button", { name: "Trang 1", exact: true })).toHaveAttribute("aria-current", "page");
    const firstCard = list.getByRole("article").first();
    await expect(firstCard).toHaveAttribute("aria-label", newDefaultName!);
    await expect(firstCard).toHaveAttribute("data-default", "true");
    await expect(firstCard.getByText("Mặc định", { exact: true }).first()).toBeVisible();
    for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await list.screenshot({ path: info.outputPath(`default-cv-first-${width}.png`) });
    }
    await page.reload();
    await expect(list.getByRole("article").first()).toHaveAttribute("aria-label", newDefaultName!);
});
