import { test, expect } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

let stop: (() => Promise<void>) | undefined;
test.beforeAll(async () => { stop = await startSubscriptionAuthServer({ role: 'RECRUITER' }); });
test.afterAll(async () => { await stop?.(); });
test.beforeEach(async ({ page }) => {
    const login = await page.request.post('/api/bff/auth/login', { data: { email: 'dashboard@example.test', password: 'Test123456!', role: 'recruiter' } });
    expect(login.ok()).toBe(true);
    const { csrfToken } = await (await page.request.get('/api/bff/auth/csrf')).json();
    const catalogs = await (await page.request.get('/api/bff/recruiter/company/catalogs')).json();
    const existing = await page.request.get('/api/bff/recruiter/company');
    if (existing.status() === 404) {
        const company = await page.request.post('/api/bff/recruiter/company', {
            headers: { 'X-CSRF-Token': csrfToken }, data: { name: 'Dashboard test company', taxCode: '0123456789', description: 'Isolated dashboard test.', industryIds: [catalogs.industries[0].id], city: catalogs.locations[0].name },
        });
        expect(company.ok()).toBe(true);
    }
});

test('dashboard uses the new APIs, keeps summary all-time and renders every supported period', async ({ page }, info) => {
    const oldRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/recruiter/stats/')) oldRequests.push(request.url()); });
    await page.goto('/recruiter/dashboard');
    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(page.getByRole('region', { name: 'Lịch trình', exact: true })).toBeVisible();
    await expect(page.locator('.dashboard-compose')).toHaveAttribute('href', '/recruiter/jobs/new');
    await expect(page.locator('.dashboard-find-candidates')).toHaveAttribute('href', '/recruiter/candidates');
    const totals = await page.locator('.stat-card strong').allTextContents();
    for (const period of ['1m', '2m', '3m', '1y', 'all']) {
        const response = page.waitForResponse(value => value.url().includes(`/recruiter/dashboard/application-trends?period=${period}`));
        await page.getByLabel('Khoảng thống kê', { exact: true }).selectOption(period);
        expect((await response).status()).toBe(200);
        await expect(page.locator('.dashboard-line-chart')).toBeVisible();
        if (period === '1m') {
            await expect(page.locator('.dashboard-chart-subtitle')).toHaveText('Tháng 12/2026 · Theo ngày');
            await expect(page.locator('.dashboard-line-chart')).toContainText('01/12');
            await expect(page.locator('.dashboard-line-chart')).toContainText('07/12');
        }
        await expect(page.locator('.stat-card strong')).toHaveText(totals);
    }
    expect(oldRequests).toEqual([]);
    await page.screenshot({ path: info.outputPath('recruiter-dashboard-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await page.screenshot({ path: info.outputPath('recruiter-dashboard-mobile.png'), fullPage: true });
});

test('partial outages keep summary intact and a successful empty chart shows zero', async ({ page }) => {
    await page.goto('/recruiter/dashboard');
    await expect(page.locator('.stat-card')).toHaveCount(4);
    await page.route('**/api/bff/recruiter/dashboard/application-trends?*', route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }));
    await page.getByLabel('Khoảng thống kê', { exact: true }).selectOption('3m');
    const chart = page.getByRole('region', { name: 'Số lượng ứng tuyển', exact: true });
    await expect(chart.getByRole('alert')).toBeVisible();
    await expect(page.locator('.stat-card')).toHaveCount(4);
    await page.unroute('**/api/bff/recruiter/dashboard/application-trends?*');
    await page.route('**/api/bff/recruiter/dashboard/application-trends?*', route => route.fulfill({ json: {
        period: '3m', interval: 'month', timezone: 'Asia/Ho_Chi_Minh', from: '2026-09-30T17:00:00Z', to: '2026-12-07T05:00:00Z', totalApplications: 0,
        buckets: [{ date: '2026-10-01', count: 0 }, { date: '2026-11-01', count: 0 }, { date: '2026-12-01', count: 0 }],
    } }));
    await chart.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await expect(chart.locator('.stats-empty')).toBeVisible();
    await expect(chart.locator('.dashboard-count-chip')).toHaveText('0 lượt');
});
