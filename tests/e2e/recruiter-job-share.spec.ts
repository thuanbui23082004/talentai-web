import { expect, test } from '@playwright/test';
import { mockEditableJob } from '@/mocks/fixtures/editable-job';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { stopAuth = await startSubscriptionAuthServer({ role: 'RECRUITER' }); });
test.afterAll(async () => { await stopAuth?.(); });

test('shares only public recruiting jobs and shows operation results in the shared toast', async ({ page }) => {
    test.setTimeout(180000);
    const signup = await page.request.post('/api/bff/auth/register', { data: { email: `share-${crypto.randomUUID()}@example.test`, password: 'TalentAI123!', fullName: 'Job share test', role: 'recruiter' } });
    expect(signup.status()).toBe(201);
    const { csrfToken } = await signup.json();
    const catalogs = await (await page.request.get('/api/bff/recruiter/company/catalogs')).json();
    const existing = await page.request.get('/api/bff/recruiter/company');
    const initialized = await page.request.fetch('/api/bff/recruiter/company', { method: existing.status() === 404 ? 'POST' : 'PUT', headers: { 'X-CSRF-Token': csrfToken }, data: { name: 'Job share test', taxCode: '0123456789', description: 'Isolated job sharing company.', industryIds: [catalogs.industries[0].id], city: catalogs.locations[0].name } });
    expect(initialized.ok()).toBe(true);

    const job = { ...mockEditableJob, status: 'open', applicationDeadline: '2099-12-31', posting: undefined };
    let publicAvailable = true;
    let publicReads = 0;
    await page.route(`**/api/bff/recruiter/jobs/${job.id}`, route => route.fulfill({ json: job }));
    await page.route(`**/api/bff/jobs/${job.id}`, route => {
        publicReads++;
        return route.fulfill(publicAvailable ? { json: job } : { status: 404, json: { error: { code: 'NOT_FOUND' } } });
    });
    await page.route(`**/api/bff/recruiter/jobs/${job.id}/pause`, route => {
        job.status = 'paused';
        return route.fulfill({ json: job });
    });
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => {
            const state = window as Window & { copiedJobLink?: string; rejectClipboard?: boolean };
            if (state.rejectClipboard) throw new DOMException('denied', 'NotAllowedError');
            state.copiedJobLink = text;
        } } });
    });
    await page.goto(`/recruiter/jobs/${job.id}`);
    const heading = page.getByRole('heading', { name: 'Chi tiết tin tuyển dụng', exact: true });
    await expect(heading).toBeVisible();
    const before = await heading.boundingBox();
    const share = page.getByRole('button', { name: 'Chia sẻ', exact: true });
    await share.click();
    const toast = page.locator('.ui-toast:not([data-limited])').filter({ hasText: 'Đã sao chép liên kết tin tuyển dụng công khai.' });
    await expect(toast).toBeVisible();
    expect(await page.evaluate(() => (window as Window & { copiedJobLink?: string }).copiedJobLink)).toBe(`http://127.0.0.1:3100/jobs/${job.id}`);
    expect(publicReads).toBe(1);
    const toastBox = await toast.boundingBox();
    expect(toastBox!.x).toBeGreaterThan(page.viewportSize()!.width / 2);
    expect(toastBox!.y).toBeGreaterThan(page.viewportSize()!.height / 2);
    expect((await heading.boundingBox())!.y).toBe(before!.y);
    await expect(page.locator('.detail-feedback')).toHaveCount(0);

    publicAvailable = false;
    await page.evaluate(() => { (window as Window & { copiedJobLink?: string }).copiedJobLink = undefined; });
    await share.click();
    await expect(page.locator('.ui-toast:not([data-limited])').filter({ hasText: 'Chỉ có thể chia sẻ tin đang tuyển' })).toBeVisible();
    expect(await page.evaluate(() => (window as Window & { copiedJobLink?: string }).copiedJobLink)).toBeUndefined();

    publicAvailable = true;
    await page.evaluate(() => { (window as Window & { rejectClipboard?: boolean }).rejectClipboard = true; });
    await share.click();
    await expect(page.locator('.ui-toast:not([data-limited])').filter({ hasText: 'Chưa thể kiểm tra hoặc sao chép liên kết công khai' })).toBeVisible();

    await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận', exact: true }).click();
    await expect(page.locator('.ui-toast:not([data-limited])').filter({ hasText: 'Đã cập nhật trạng thái tin tuyển dụng.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mở lại', exact: true })).toBeVisible();
    const readsBefore = publicReads;
    await share.click();
    expect(publicReads).toBe(readsBefore);
    await expect(page.locator('.ui-toast:not([data-limited])').filter({ hasText: 'Chỉ có thể chia sẻ tin đang tuyển' })).toBeVisible();
});
