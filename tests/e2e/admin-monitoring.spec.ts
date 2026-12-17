import { expect, test, type Page } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

let closeAuth: (() => Promise<void>) | undefined;

test.beforeAll(async () => {
  if (process.env.SUBSCRIPTION_E2E_AUTH_STUB === '1') {
    closeAuth = await startSubscriptionAuthServer({ role: 'ADMIN' });
  }
});

test.afterAll(async () => {
  await closeAuth?.();
});

test.beforeEach(async ({ page }) => {
  await page.route('**/api/bff/admin/monitoring/health', (route) =>
    route.fulfill({
      json: {
        scope: 'gateway-readiness',
        checkedAt: '2026-12-17T08:00:00Z',
        services: [
          {
            id: 'gateway',
            name: 'API Gateway',
            status: 'UP',
            checkedAt: '2026-12-17T08:00:00Z',
            responseTimeMs: 12,
            source: 'gateway-liveness',
          },
          {
            id: 'redis',
            name: 'Redis (qua Gateway)',
            status: 'UP',
            checkedAt: '2026-12-17T08:00:00Z',
            source: 'gateway-readiness',
          },
        ],
      },
    }),
  );
});

test.setTimeout(90000);

async function login(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel('Email', { exact: true }).fill('admin@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('TalentAI2026!');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.locator('.admin-cards')).toBeVisible({ timeout: 20000 });
  await page.goto('/admin/monitoring');
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(10);
}

test('system log server-side filters, details, error recovery and mobile layout', async ({ page }, info) => {
  await page.goto('/admin/monitoring');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await login(page);

  await expect(page.locator('.admin-monitoring-summary > div')).toHaveCount(4);

  await page.getByLabel('Mức nhật ký', { exact: true }).selectOption('ERROR');
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(6);

  await page.getByLabel('Phân loại', { exact: true }).selectOption('PAYMENT');
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(3);

  await page.getByLabel('Mã HTTP', { exact: true }).fill('502');
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(3);

  await page.getByRole('button', { name: 'Xem chi tiết', exact: true }).first().click();
  const detail = page.getByRole('dialog', { name: 'Chi tiết nhật ký hệ thống' });
  await expect(detail).toBeVisible();
  await expect(detail).toContainText('/api/v1/payments/orders');
  await expect(detail).toContainText('198.51.100.24');
  await page.keyboard.press('Escape');

  await page.getByLabel('Mã HTTP', { exact: true }).fill('999');
  await expect(page.locator('.admin-main [role=alert]:visible')).toContainText('100 đến 599');
  await page.getByLabel('Mã HTTP', { exact: true }).fill('');

  await page.getByLabel('Từ ngày', { exact: true }).fill('2026-12-17');
  await page.getByLabel('Đến ngày', { exact: true }).fill('2026-12-01');
  await expect(page.locator('.admin-main [role=alert]:visible')).toContainText('Ngày kết thúc');

  await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(10);

  await page.getByLabel('Tìm kiếm', { exact: true }).fill('khong-co-ban-ghi');
  await expect(page.getByText('Không có bản ghi phù hợp.', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(10);

  await page.route('**/api/bff/admin/system-logs?*', (route) =>
    route.fulfill({ status: 500, json: { error: { code: 'INTERNAL_ERROR' } } }),
  );
  await page.getByRole('button', { name: 'Làm mới', exact: true }).click();
  await expect(page.locator('.admin-state[role=alert]')).toBeVisible();
  await page.unroute('**/api/bff/admin/system-logs?*');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(10);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('monitoring-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 360, height: 800 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(360);
  await page.screenshot({ path: info.outputPath('monitoring-mobile.png'), fullPage: true });
});

test('anomalies server-side filters, type breakdown chips and read-only detail dialog', async ({ page }, info) => {
  await login(page);
  await page.getByRole('button', { name: 'Hoạt động bất thường', exact: true }).click();
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(10);
  await expect(page.locator('.admin-monitoring-type-chip')).toHaveCount(6);

  await page
    .locator('.admin-monitoring-type-chip')
    .filter({ hasText: 'Đăng nhập thất bại liên tiếp' })
    .click();
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(2);

  await page.getByRole('button', { name: 'Xem chi tiết', exact: true }).first().click();
  const detail = page.getByRole('dialog', {
    name: 'Chi tiết hoạt động bất thường',
    exact: true,
  });
  await expect(detail).toBeVisible();
  await expect(detail).toContainText('203.0.113.15');
  await expect(detail).toContainText('chế độ chỉ đọc');
  await expect(detail.getByRole('button', { name: 'Tiếp tục' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
  await page.getByLabel('Mức độ', { exact: true }).selectOption('MEDIUM');
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(2);

  await page.setViewportSize({ width: 360, height: 800 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(360);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('monitoring-anomalies-mobile.png'), fullPage: true });
});

test('unavailable monitoring sources keep health visible and hide empty metrics and filters', async ({ page }, info) => {
  await login(page);
  await expect(page.locator('.admin-health-card')).toHaveCount(2);
  await expect(page.locator('.admin-health-count')).toHaveText('2/2 nguồn đang hoạt động');

  const unavailable = { status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } };
  await page.route('**/api/bff/admin/system-logs?*', (route) => route.fulfill(unavailable));
  await page.route('**/api/bff/admin/anomalies?*', (route) => route.fulfill(unavailable));
  await page.route('**/api/bff/admin/anomalies/summary*', (route) => route.fulfill(unavailable));

  const refreshedHealth = page.waitForRequest('**/api/bff/admin/monitoring/health');
  await page.getByRole('button', { name: 'Làm mới', exact: true }).click();
  await refreshedHealth;

  await expect(page.locator('.admin-monitoring-unavailable')).toContainText(
    'Máy chủ chưa cung cấp nhật ký hệ thống',
  );
  await expect(page.locator('.admin-monitoring-summary')).toHaveCount(0);
  await expect(page.locator('.admin-monitoring-filters')).toHaveCount(0);
  await expect(page.locator('.admin-health-card[data-health=UP]')).toHaveCount(2);

  await page.getByRole('button', { name: 'Hoạt động bất thường', exact: true }).click();
  await expect(page.locator('.admin-monitoring-unavailable')).toContainText(
    'Máy chủ chưa cung cấp cảnh báo bất thường',
  );

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: info.outputPath('monitoring-unavailable-desktop.png'),
    fullPage: true,
  });
  await page.setViewportSize({ width: 375, height: 900 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(375);

  await page.getByRole('button', { name: 'Nhật ký hệ thống', exact: true }).click();
  await page.unroute('**/api/bff/admin/system-logs?*');
  await page.getByRole('button', { name: 'Kiểm tra lại nguồn', exact: true }).click();
  await expect(page.locator('.admin-monitoring-table tbody tr')).toHaveCount(10);
  await expect(page.locator('.admin-monitoring-summary > div')).toHaveCount(3);
  await expect(page.locator('.admin-monitoring-filters')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(375);
});
