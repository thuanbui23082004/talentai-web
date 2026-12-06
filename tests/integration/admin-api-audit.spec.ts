import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

function credentials() {
  const file = process.env.TALENTAI_ADMIN_ENV_FILE;
  if (!file) throw new Error('Missing private local admin env path.');
  const values = Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  return { email: values.ADMIN_DEV_EMAIL, password: values.ADMIN_DEV_PASSWORD, role: 'admin' };
}
test('existing admin panels consume real audit/location/statistics APIs and legacy order links', async ({ page }, info) => {
  test.setTimeout(360_000);
  let nextRequest = Date.now();
  await page.route('**/api/bff/**', async route => {
    const start = Math.max(Date.now(), nextRequest); nextRequest = start + 2500;
    await new Promise(resolve => setTimeout(resolve, Math.max(0, start - Date.now())));
    await route.continue();
  });
  const login = await page.request.post('/api/bff/auth/login', { data: credentials(), headers: { Origin: 'http://localhost:3100' } });
  expect(login.status()).toBe(200);
  try {
    await test.step('real audit detail replaces list-only data', async () => {
      await page.goto('/admin/activity-logs');
      const table = page.locator('.admin-activity-table');
      await expect(table.locator('tbody tr').first()).toBeVisible();
      const response = page.waitForResponse(item => /\/api\/bff\/admin\/activity-logs\/[0-9a-f-]{36}$/.test(item.url()));
      await table.locator('tbody tr').first().getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
      const detail = await response; expect(detail.status()).toBe(200);
      const value = await detail.json();
      await expect(page.locator('#activity-detail')).toContainText(value.id);
      if (value.metadata?.note) await expect(page.locator('#activity-detail')).toContainText(value.metadata.note);
      await page.screenshot({ path: info.outputPath('audit-detail-desktop.png'), fullPage: true });
      await page.setViewportSize({ width: 375, height: 812 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath('audit-detail-mobile.png'), fullPage: true });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.reload();
      await expect(table.locator('tbody tr').first()).toBeVisible();
      const pattern = '**/api/bff/admin/activity-logs/*';
      await page.route(pattern, async route => {
        await new Promise(resolve => setTimeout(resolve, 1500));
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Injected UI error test' } }) });
      });
      await table.locator('tbody tr').first().getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
      const panel = page.locator('section[aria-live="polite"]');
      await expect(panel.locator('.admin-skeleton')).toBeVisible();
      await expect(panel.getByRole('alert')).toBeVisible();
      await page.unroute(pattern);
      await panel.getByRole('button', { name: 'Thử lại', exact: true }).click();
      await expect(page.locator('#activity-detail')).toContainText(value.id);
    });
    await test.step('existing location table is real and read-only', async () => {
      await page.goto('/admin/catalog');
      const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/catalog/locations?'));
      await page.getByRole('button', { name: 'Địa điểm', exact: true }).click();
      expect((await response).status()).toBe(200);
      await expect(page.locator('.admin-catalog-table tbody tr').first()).toBeVisible();
      await expect(page.getByRole('button', { name: 'Thêm danh mục', exact: true })).toBeDisabled();
      const buttons = page.locator('.admin-catalog-table').getByRole('button', { name: /^(Chỉnh sửa|Xóa)$/ });
      expect(await buttons.count()).toBeGreaterThan(0);
      for (const button of await buttons.all()) await expect(button).toBeDisabled();
      await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill('AUDIT_NO_MATCH_20261129');
      await expect(page.locator('.admin-catalog-table tbody tr')).toHaveCount(0);
      await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill('');
      await expect(page.locator('.admin-catalog-table tbody tr').first()).toBeVisible();
      await page.screenshot({ path: info.outputPath('locations-real.png'), fullPage: true });
    });
    await test.step('partial statistics renders available totals and real day/week/month chart', async () => {
      const overviewResponse = page.waitForResponse(item => new URL(item.url()).pathname === '/api/bff/admin/stats/overview', { timeout: 90_000 });
      await page.goto('/admin/statistics');
      expect((await overviewResponse).status()).toBe(200);
      await expect(page.locator('.admin-statistics-snapshot')).toBeVisible();
      await expect(page.locator('#statistics-metric')).toHaveValue('new_companies');
      await expect(page.locator('#statistics-metric option')).toHaveCount(1);
      await expect(page.locator('.admin-chart-canvas')).toBeVisible();
      for (const interval of ['week', 'month']) {
        const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/stats/timeseries?') && item.url().includes('interval=' + interval));
        await page.locator('#statistics-interval').selectOption(interval);
        expect((await response).status()).toBe(200);
      }
      await expect(page.locator('#statistics-applications, #statistics-industries, #statistics-recruitment')).toHaveCount(0);
      await page.screenshot({ path: info.outputPath('statistics-partial-real.png'), fullPage: true });
    });
    await test.step('existing direct payment-detail URL reads the requested real order', async () => {
      const list = await page.request.get('/api/bff/admin/orders?page=1&pageSize=1');
      expect(list.status()).toBe(200);
      const order = (await list.json()).items[0];
      if (!order) throw new Error('No real order fixture for existing direct detail route.');
      const response = page.waitForResponse(item => item.url().endsWith('/api/bff/admin/orders/' + order.id), { timeout: 90_000 });
      await page.goto('/admin/payments/' + order.id);
      expect((await response).status()).toBe(200);
      await expect(page.locator('.admin-main')).toContainText(order.orderCode);
      const reloadedDetail = page.waitForResponse(item => item.url().endsWith('/api/bff/admin/orders/' + order.id), { timeout: 90_000 });
      await page.reload();
      expect((await reloadedDetail).status()).toBe(200);
      await expect(page.locator('.admin-main')).toContainText(order.orderCode);
    });
  } finally {
    const response = await page.request.get('/api/bff/auth/csrf');
    if (response.ok()) {
      const value = await response.json();
      await page.request.post('/api/bff/auth/logout', { data: {}, headers: { Origin: 'http://localhost:3100', 'X-CSRF-Token': value.csrfToken } });
    }
  }
});
