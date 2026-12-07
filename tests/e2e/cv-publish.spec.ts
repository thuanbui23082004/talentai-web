import { test, expect, type Page } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";
import type { components } from "@/lib/api/generated/schema";

const live = process.env.CV_PUBLISH_REAL_SMOKE === "1";
let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
    if (!live) closeAuth = await startSubscriptionAuthServer({ role: "CANDIDATE", isolateAccounts: true });
});
test.afterAll(async () => { await closeAuth?.(); });
test.setTimeout(120_000);

async function createDraft(page: Page) {
    const registered = await page.request.post("/api/bff/auth/register", { data: {
        email: `cv-publish-${crypto.randomUUID()}@example.test`, password: `CV-${crypto.randomUUID()}-aA1!`,
        fullName: "CV Publish Review", role: "candidate", acceptedPrivacyPolicy: true,
    } });
    expect(registered.status()).toBe(201);
    const { csrfToken } = await registered.json();
    const headers = { "X-CSRF-Token": csrfToken };
    const created = await page.request.post("/api/bff/cv-documents", { headers, data: {
        clientRequestId: crypto.randomUUID(), title: "CV Frontend Review",
        source: { kind: "template", templateId: "modern-5", locale: "vi" },
    } });
    expect(created.status()).toBe(201);
    const draft: components["schemas"]["CvEditorDocument"] = await created.json();
    return { draft, headers };
}

test("exports a saved draft, uploads its PDF, and persists it in application CVs", async ({ page }, info) => {
    const { draft, headers } = await createDraft(page);
    let resume: components["schemas"]["UploadedCv"] | undefined;
    try {
        await page.goto("/candidate/cv");
        const ready = page.getByRole("region", { name: "CV dùng để ứng tuyển", exact: true });
        const drafts = page.getByRole("region", { name: "CV đang được tạo từ mẫu", exact: true });
        const card = drafts.getByRole("article", { name: draft.title, exact: true });
        const add = card.getByRole("button", { name: "Thêm vào CV ứng tuyển", exact: true });
        let uploads = 0;
        page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname === "/api/bff/cvs") uploads++; });
        let release: () => void = () => {};
        const gate = new Promise<void>(resolve => { release = resolve; });
        await page.route(`**/cv-documents/${draft.id}/export-pdf`, async route => { await gate; await route.continue(); });
        await add.click();
        await expect(add).toBeDisabled();
        await expect(page.locator('.ui-toast[data-type="loading"]')).toContainText("Đang tạo và lưu CV ứng tuyển");
        release();
        await expect(ready.getByRole("article")).toHaveCount(1, { timeout: 60_000 });
        await expect(card).toBeVisible();
        expect(uploads).toBe(1);
        const listed = await page.request.get("/api/bff/cvs");
        expect(listed.status()).toBe(200);
        const cvs: components["schemas"]["UploadedCv"][] = await listed.json();
        resume = cvs[0];
        expect(resume.contentType).toBe("application/pdf");
        expect(resume.sizeBytes).toBeGreaterThan(100);
        expect(resume.fileName).toMatch(/CV.*Frontend.*Review.*\.pdf$/);
        const file = await page.request.get(`/api/bff/cvs/${resume.id}/file?disposition=inline`);
        expect(file.status()).toBe(200);
        expect((await file.body()).subarray(0, 5).toString()).toBe("%PDF-");
        await page.reload();
        await expect(ready.getByRole("article")).toHaveCount(1);
        await expect(card).toBeVisible();
        if (live) {
            const access = (await page.context().cookies()).find(cookie => cookie.name === "access_token")?.value;
            expect(access).toBeTruthy();
            const backend = process.env.BACKEND_API_URL ?? "http://localhost:3000/api/v1";
            const persisted = await page.request.get(`${backend.replace(/\/$/, "")}/cvs`, {
                headers: { Authorization: `Bearer ${access}` },
            });
            expect(persisted.status()).toBe(200);
            expect((await persisted.json()).data.items).toEqual(expect.arrayContaining([
                expect.objectContaining({ id: resume.id, contentType: "application/pdf", sizeBytes: resume.sizeBytes }),
            ]));
        }
        for (const width of [1280, 375]) {
            await page.setViewportSize({ width, height: 900 });
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
            await card.screenshot({ path: info.outputPath(`draft-card-${width}.png`) });
            await ready.screenshot({ path: info.outputPath(`application-cvs-${width}.png`) });
        }
        await info.attach("persisted-cv", { body: JSON.stringify({ live, sourceDocumentId: draft.id, sourceVersion: draft.version, resume }, null, 2), contentType: "application/json" });
    } finally {
        if (resume) expect((await page.request.delete(`/api/bff/cvs/${resume.id}`, { headers })).status()).toBe(204);
        expect((await page.request.delete(`/api/bff/cv-documents/${draft.id}?expectedVersion=${draft.version}`, { headers })).status()).toBe(204);
    }
});

test("failed export or upload keeps the draft and only reports success after retry", async ({ page }) => {
    test.skip(live, "Failure scenarios use intercepted requests in mock mode.");
    const { draft, headers } = await createDraft(page);
    await page.goto("/candidate/cv");
    const drafts = page.getByRole("region", { name: "CV đang được tạo từ mẫu", exact: true });
    const card = drafts.getByRole("article", { name: draft.title, exact: true });
    const add = card.getByRole("button", { name: "Thêm vào CV ứng tuyển", exact: true });
    const ready = page.getByRole("region", { name: "CV dùng để ứng tuyển", exact: true });
    let uploads = 0;
    page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname === "/api/bff/cvs") uploads++; });
    await page.route("**/export-pdf", route => route.fulfill({ status: 409, json: { error: { code: "CV_VERSION_CONFLICT", message: "Changed" } } }));
    await add.click();
    await expect(page.locator('.ui-toast[data-type="error"]')).toContainText("CV đã được cập nhật");
    expect(uploads).toBe(0);
    await expect(ready.getByRole("article")).toHaveCount(0);
    await page.unroute("**/export-pdf");
    await page.route("**/api/bff/cvs", route => route.request().method() === "POST"
        ? route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE", message: "Unavailable" } } }) : route.continue());
    await add.click();
    await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Chưa xác nhận được CV đã lưu");
    await expect(card).toBeVisible();
    await expect(ready.getByRole("article")).toHaveCount(0);
    await page.unroute("**/api/bff/cvs");
    await add.click();
    await expect(ready.getByRole("article")).toHaveCount(1, { timeout: 60_000 });
    await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText("Đã thêm CV");
    expect(uploads).toBe(2);
    await page.request.delete(`/api/bff/cv-documents/${draft.id}?expectedVersion=${draft.version}`, { headers });
});
