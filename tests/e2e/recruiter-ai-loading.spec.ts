import { expect, test } from '@playwright/test';
import { mockEditableJob } from '@/mocks/fixtures/editable-job';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { stopAuth = await startSubscriptionAuthServer({ role: 'RECRUITER' }); });
test.afterAll(async () => { await stopAuth?.(); });
function gate() {
    let release!: () => void;
    const promise = new Promise<void>(resolve => { release = resolve; });
    return { promise, release };
}

test('reserves the ranking layout through staged loading and keeps data visible during refresh', async ({ page }, info) => {
    test.setTimeout(180000);
    const signup = await page.request.post('/api/bff/auth/register', { data: { email: `ai-loading-${crypto.randomUUID()}@example.test`, password: 'TalentAI123!', fullName: 'AI loading test', role: 'recruiter' } });
    expect(signup.status()).toBe(201);
    const { csrfToken } = await signup.json();
    const catalogs = await (await page.request.get('/api/bff/recruiter/company/catalogs')).json();
    const existing = await page.request.get('/api/bff/recruiter/company');
    expect((await page.request.fetch('/api/bff/recruiter/company', { method: existing.status() === 404 ? 'POST' : 'PUT', headers: { 'X-CSRF-Token': csrfToken }, data: { name: 'AI loading test', taxCode: '0123456789', description: 'Isolated loading test company.', industryIds: [catalogs.industries[0].id], city: catalogs.locations[0].name } })).ok()).toBe(true);

    const access = gate(), data = gate(), match = gate(), refresh = gate();
    const job = mockEditableJob;
    const applicationId = crypto.randomUUID();
    const applicant = { id: applicationId, jobId: job.id, applicantId: crypto.randomUUID(), resumeId: crypto.randomUUID(), fullName: 'Ứng viên kiểm thử', avatarUrl: '/images/states/mascot-empty.webp', email: 'candidate@example.test', phone: '0901234567', status: 'submitted', version: 0, appliedAt: '2026-11-25T08:00:00Z' };
    let refreshing = false;
    try {
        await page.route('**/api/bff/subscriptions/me', async route => { await access.promise; await route.fulfill({ json: { status: 'ACTIVE', startedAt: '2020-01-01T00:00:00Z', expiresAt: '2099-01-01T00:00:00Z', quotas: { AI_MATCHING: { limit: true } } } }); });
        await page.route('**/api/bff/recruiter/jobs?*', async route => { await data.promise; await route.fulfill({ json: { items: [job], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }); });
        await page.route(`**/api/bff/matching/jobs/${job.id}/rankings?*`, async route => { await data.promise; if (refreshing) await refresh.promise; await route.fulfill({ json: { jobId: job.id, page: 0, size: 20, total: 1, items: [{ applicationId, rank: 1, score: 43, scoredAt: '2026-11-25T08:00:00Z' }] } }); });
        await page.route(`**/api/bff/recruiter/jobs/${job.id}/applications?*`, async route => { await data.promise; if (refreshing) await refresh.promise; await route.fulfill({ json: { items: [applicant], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }); });
        await page.route(`**/api/bff/matching/applications/${applicationId}`, async route => { await match.promise; await route.fulfill({ json: { applicationId, jobId: job.id, status: 'SCORED', score: 43, scoredAt: '2026-11-25T08:00:00Z', details: { score: 43, semantic_score: 23.1, skill_score: 80, matched_skills: ['React'], missing_skills: ['Testing'], explanation: 'Gợi ý từ AI cho hồ sơ kiểm thử.', field_scores: {} } } }); });
        await page.goto(`/recruiter/candidates/ai?jobId=${job.id}`);
        const loading = page.getByRole('status', { name: 'Đang tải bảng xếp hạng AI', exact: true });
        await expect(loading).toBeVisible();
        await expect(page.locator('.air-ranking-card')).toBeVisible();
        await expect(page.locator('.air-detail-card')).toBeVisible();
        const jobBefore = await page.locator('.air-job-card').boundingBox();
        const detailBefore = await page.locator('.air-detail-card').boundingBox();
        const rankingBefore = await page.locator('.air-ranking-card').boundingBox();
        await page.screenshot({ path: info.outputPath('ai-ranking-loading.png') });
        await page.setViewportSize({ width: 375, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.setViewportSize({ width: 1280, height: 720 });
        access.release();
        await expect(loading).toBeVisible();
        await expect(page.getByText('Chọn ứng viên để xem kết quả AI và thông tin hồ sơ.')).toHaveCount(0);
        data.release();
        await expect(loading).toHaveCount(0);
        await expect(page.getByRole('status', { name: 'Đang tải kết quả AI', exact: true })).toBeVisible();
        await expect(page.locator('.air-detail-name')).toHaveText(applicant.fullName);
        await expect(page.locator('.air-detail-avatar img')).toHaveAttribute('src', applicant.avatarUrl);
        await expect(page.locator('.air-candidate-avatar img')).toHaveAttribute('src', applicant.avatarUrl);
        expect((await page.locator('.air-job-card').boundingBox())!.y).toBeCloseTo(jobBefore!.y, 0);
        expect(Math.abs((await page.locator('.air-detail-card').boundingBox())!.y - detailBefore!.y)).toBeLessThan(2);
        await expect.poll(async () => Math.abs((await page.locator('.air-ranking-card').boundingBox())!.height - rankingBefore!.height)).toBeLessThan(2);
        match.release();
        await expect(page.locator('.air-gauge-number')).toHaveText('43%');
        refreshing = true;
        const request = page.waitForRequest(`**/api/bff/matching/jobs/${job.id}/rankings?*`);
        await page.getByRole('button', { name: 'Cập nhật kết quả', exact: true }).click();
        await request;
        await expect(loading).toHaveCount(0);
        await expect(page.locator('.air-candidate-name')).toHaveText(applicant.fullName);
        await expect(page.locator('.air-gauge-number')).toHaveText('43%');
        refresh.release();
    } finally { access.release(); data.release(); match.release(); refresh.release(); }
});
