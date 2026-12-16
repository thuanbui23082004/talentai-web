import { ensureDashboardCompany } from '../support/dashboard-company';
import { test, expect } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

let stop: (() => Promise<void>) | undefined;
test.beforeAll(async () => { stop = await startSubscriptionAuthServer({ role: 'RECRUITER' }); });
test.afterAll(async () => { await stop?.(); });
test.beforeEach(async ({ page }) => {
    const login = await page.request.post('/api/bff/auth/login', { data: { email: 'dashboard@example.test', password: 'Test123456!', role: 'recruiter' } });
    expect(login.ok()).toBe(true);
    await ensureDashboardCompany(page);
});

test('dashboard uses the new APIs, keeps summary all-time and shows only this month', async ({ page }, info) => {
    const oldRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/recruiter/stats/')) oldRequests.push(request.url()); });
    const periods: string[] = [];
    page.on('request', request => {
        const url = new URL(request.url());
        if (url.pathname.endsWith('/dashboard/application-trends')) periods.push(url.searchParams.get('period') ?? '');
    });
    await page.goto('/recruiter/dashboard');
    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(page.getByRole('region', { name: 'Lịch trình', exact: true })).toBeVisible();
    await expect(page.locator('.dashboard-compose')).toHaveAttribute('href', '/recruiter/jobs/new');
    await expect(page.locator('.dashboard-find-candidates')).toHaveAttribute('href', '/recruiter/candidates');
    await expect(page.locator('.dashboard-line-chart')).toBeVisible();
    expect(periods).toEqual(['1m']);
    await expect(page.locator('.dashboard-chart-subtitle')).toHaveText('Tháng 12/2026 · Theo ngày');
    await expect(page.locator('.dashboard-chart-panel select, .dashboard-chart-panel details')).toHaveCount(0);
    const cards = await page.locator('.stats-cards').boundingBox();
    const calendar = await page.locator('.dashboard-calendar').boundingBox();
    expect(calendar!.y).toBeCloseTo(cards!.y, 0);
    expect(calendar!.x).toBeGreaterThan(cards!.x + cards!.width);
    expect(oldRequests).toEqual([]);
    await page.screenshot({ path: info.outputPath('recruiter-dashboard-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await page.screenshot({ path: info.outputPath('recruiter-dashboard-mobile.png'), fullPage: true });
});

test('partial outages keep summary intact and a successful empty chart shows zero', async ({ page }) => {
    await page.route('**/api/bff/recruiter/dashboard/application-trends?*', route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }));
    await page.goto('/recruiter/dashboard');
    const chart = page.getByRole('region', { name: 'Số lượng ứng tuyển', exact: true });
    await expect(chart.getByRole('alert')).toBeVisible();
    await expect(page.locator('.stat-card')).toHaveCount(4);
    await page.unroute('**/api/bff/recruiter/dashboard/application-trends?*');
    await page.route('**/api/bff/recruiter/dashboard/application-trends?*', route => route.fulfill({ json: {
        period: '1m', interval: 'day', timezone: 'Asia/Ho_Chi_Minh', from: '2026-11-30T17:00:00Z', to: '2026-12-07T05:00:00Z', totalApplications: 0,
        buckets: [{ date: '2026-12-01', count: 0 }],
    } }));
    await chart.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await expect(chart.locator('.stats-empty')).toBeVisible();
    await expect(chart.locator('.dashboard-count-chip')).toHaveText('0 lượt');
});
