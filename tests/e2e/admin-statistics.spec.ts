import { expect, test, type Page } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';
let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
  if (process.env.SUBSCRIPTION_E2E_AUTH_STUB === '1') closeAuth = await startSubscriptionAuthServer({ role: 'ADMIN' });
});
test.afterAll(async () => { await closeAuth?.(); });
test.beforeEach(async ({ page }) => {
  await page.route('**/api/bff/admin/stats/breakdown', route => route.fulfill({ json: {
    collectedAt: '2026-12-07T10:00:00Z', unavailableSections: [],
    users: { total: 342, candidates: 300, recruiters: 40, admins: 2, active: 338, locked: 4, disabled: 0 },
    companies: { total: 78, verified: 70, pending: 6, rejected: 1, unverified: 1, suspended: 0 },
    jobs: { total: 123, includingDeleted: 125, softDeleted: 2, byStatus: { ACTIVE: 78, PENDING_REVIEW: 21, HIDDEN: 6, DRAFT: 5, PAUSED: 5, CLOSED: 4, REJECTED: 2, EXPIRED: 2 } },
    industries: [{ id: 'industry-statistics-test', name: 'Công nghệ thông tin', companyCount: 15 }],
    finance: { totalRevenue: 0, totalOrders: 15, paidOrders: 0, pendingOrders: 6, cancelledOrders: 4, failedOrders: 5, refundedOrders: 0, refundPendingOrders: 0, revenueByProvider: {} },
  } }));
});
test.setTimeout(120000);
async function login(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel('Email', { exact: true }).fill('admin@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('TalentAI2026!');
  const response = page.waitForResponse(value => value.url().includes('/api/bff/auth/login') && value.request().method() === 'POST');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  const loginResponse = await response;
  expect(loginResponse.request().headers()['x-talentai-workspace']).toBe('admin');
  expect(loginResponse.status()).toBe(200);
  await expect(page.locator('.admin-cards')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Hệ thống', exact: true }).click();
  await page.getByRole('tab', { name: 'Thống kê và báo cáo', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/statistics$/);
  await expect(page.getByRole('region', { name: 'Xu hướng hoạt động', exact: true }).locator('.admin-chart-canvas')).toBeVisible({ timeout: 30000 });
}
test('statistics navigation, date filters, interval totals, accessible table and responsive layout', async ({ page }, info) => {
  await page.goto('/admin/statistics'); await expect(page).toHaveURL(/\/admin\/login$/);
  await login(page);
  await expect(page.getByRole('tab', { name: 'Thống kê và báo cáo', exact: true })).toHaveAttribute('aria-selected', 'true');
  const trend = page.getByRole('region', { name: 'Xu hướng hoạt động', exact: true });
  await page.getByLabel('Chỉ số biểu đồ', { exact: true }).selectOption('applications');
  await trend.getByText('Xem bảng số liệu biểu đồ', { exact: true }).click();
  await expect(trend.locator('tbody tr')).toHaveCount(5);
  await page.getByLabel('Từ ngày', { exact: true }).fill('2026-11-02');
  await page.getByLabel('Đến ngày', { exact: true }).fill('2026-11-04');
  await page.getByRole('button', { name: 'Áp dụng', exact: true }).click();
  await expect(trend.locator('.admin-statistics-total')).toContainText('367');
  await page.getByLabel('Nhóm thời gian', { exact: true }).selectOption('week');
  await expect(trend.locator('tbody tr')).toHaveCount(1);
  await expect(trend.locator('tbody')).toContainText('367');
  await page.getByLabel('Chỉ số biểu đồ', { exact: true }).selectOption('new_companies');
  await expect(trend.locator('tbody')).toContainText('15');
  await page.getByLabel('Từ ngày', { exact: true }).fill('2026-11-07');
  await expect(page.getByRole('button', { name: 'Áp dụng', exact: true })).toBeDisabled();
  await expect(page.locator('#statistics-date-error')).toContainText('Ngày kết thúc');
  await page.getByRole('button', { name: 'Toàn bộ thời gian', exact: true }).click();
  await expect(page.getByLabel('Từ ngày', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Đến ngày', { exact: true })).toHaveValue('');
  await expect(page.locator('#statistics-date-error')).toHaveCount(0);
  await page.getByLabel('Chỉ số biểu đồ', { exact: true }).selectOption('applications');
  await page.getByLabel('Nhóm thời gian', { exact: true }).selectOption('day');
  await expect(trend.locator('tbody tr')).toHaveCount(5);
  await expect(trend.locator('.admin-statistics-total')).toContainText('591');
  await expect(page.locator('#statistics-applications, #statistics-industries, #statistics-recruitment')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await page.screenshot({ path: info.outputPath('statistics-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('statistics-mobile.png'), fullPage: true });
  await page.reload(); await expect(page.getByRole('heading', { name: 'Thống kê và báo cáo', exact: true })).toBeVisible();
});
test('statistics loading, partial errors, retry, empty period and expired session', async ({ page, context }) => {
  await login(page);
  await page.getByLabel('Chỉ số biểu đồ', { exact: true }).selectOption('applications');
  await page.route('**/api/bff/admin/stats/timeseries*', async route => { await new Promise(resolve => setTimeout(resolve, 700)); await route.fulfill({ status: 500, json: { error: { code: 'INTERNAL_ERROR', message: 'private upstream error' } } }); });
  await page.getByRole('button', { name: 'Làm mới', exact: true }).click();
  const app = page.getByRole('region', { name: 'Xu hướng hoạt động', exact: true });
  await expect(app.getByRole('alert')).toContainText('Không thể tải số liệu');
  await expect(page.getByText('private upstream error')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Chỉ số hoạt động hệ thống', exact: true })).toContainText('240');
  await page.unroute('**/api/bff/admin/stats/timeseries*');
  await app.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(app).toContainText('591');
  await page.route('**/api/bff/admin/stats/timeseries*', async route => { await new Promise(resolve => setTimeout(resolve, 1200)); await route.continue(); });
  await page.getByLabel('Chỉ số biểu đồ', { exact: true }).selectOption('ai_tasks');
  await expect(page.getByRole('region', { name: 'Xu hướng hoạt động', exact: true }).locator('[aria-busy=true]')).toBeVisible();
  await page.unroute('**/api/bff/admin/stats/timeseries*');
  await page.getByLabel('Từ ngày', { exact: true }).fill('2099-01-01');
  await page.getByRole('button', { name: 'Áp dụng', exact: true }).click();
  await expect(app).toContainText('Không có số liệu');
  await expect(page.getByRole('region', { name: 'Xu hướng hoạt động', exact: true })).toContainText('Không có số liệu');
  await context.clearCookies();
  await page.getByRole('button', { name: 'Làm mới', exact: true }).click();
  await expect(app.getByRole('alert')).toContainText('Phiên quản trị không còn hợp lệ');
  await expect(app.getByRole('link', { name: 'Đăng nhập admin', exact: true })).toBeVisible();
});

test('gateway metrics show supplied values and keep business details collapsed', async ({ page }, info) => {
  await page.route('**/api/bff/admin/stats/system-metrics', route => route.fulfill({ json: {
    source: 'gateway', scope: 'process-lifetime', requestCount: 2400, serverErrorCount: 0, averageLatencyMs: 15.5, apiErrorRate: 0, collectedAt: '2026-12-07T10:00:00Z',
  } }));
  await login(page);
  const performance = page.getByRole('region', { name: 'Chỉ số hoạt động hệ thống', exact: true });
  await expect(performance.locator('.admin-statistics-system > div')).toHaveCount(4);
  await expect(performance).toContainText('2.400');
  await expect(performance).toContainText('0%');
  await expect(performance.getByText('Chưa có dữ liệu', { exact: true })).toHaveCount(0);
  await expect(performance.getByText('Độ trễ API p95', { exact: true })).toHaveCount(0);
  const industry = page.locator('.admin-statistics-industry-details');
  await expect(industry).not.toHaveAttribute('open');
  await industry.locator('summary').click();
  await expect(industry.getByRole('cell', { name: 'Công nghệ thông tin', exact: true })).toBeVisible();
  await industry.locator('summary').click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('statistics-compact-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 900 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('statistics-compact-mobile.png'), fullPage: true });
});
