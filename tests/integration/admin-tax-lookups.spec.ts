import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

function credentials() {
  const file = process.env.TALENTAI_ADMIN_ENV_FILE;
  if (!file) throw new Error('Missing private local admin env path.');
  const values = Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '')]));
  return { email: values.ADMIN_DEV_EMAIL, password: values.ADMIN_DEV_PASSWORD, role: 'admin' };
}

test('company detail provides read-only industry and household lookups with explicit source warning', async ({ page }, info) => {
  test.setTimeout(360_000);
  const origin = process.env.TALENTAI_FRONTEND_URL ?? 'http://localhost:3100';
  if (new URL(origin).hostname !== 'localhost') throw new Error('Only localhost is allowed.');
  let nextRequest = Date.now();
  const browserErrors: string[] = [];
  page.on('pageerror', error => browserErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') browserErrors.push(message.text()); });
  await page.route('**/api/bff/**', async route => {
    const start = Math.max(Date.now(), nextRequest); nextRequest = start + 2000;
    await new Promise(resolve => setTimeout(resolve, Math.max(0, start - Date.now())));
    await route.continue();
  });
  const login = await page.request.post('/api/bff/auth/login', { data: credentials(), headers: { Origin: origin } });
  expect(login.status()).toBe(200);
  try {
    const companies = await page.request.get('/api/bff/admin/companies?page=1&pageSize=100');
    expect(companies.status()).toBe(200);
    const company = (await companies.json()).items.find((item: { taxCode?: string }) => /^[0-9]{10}(?:-?[0-9]{3})?$/.test(item.taxCode ?? ''));
    if (!company) throw new Error('No existing company with a valid tax code; no data modified.');
    let lookupCount = 0;
    page.on('request', request => { if (request.url().includes('/admin/tax-lookup/')) lookupCount++; });
    const capabilities = page.waitForResponse(item => item.url().endsWith('/api/bff/admin/integration'), { timeout: 90_000 });
    await page.goto('/admin/companies/' + company.id);
    expect((await capabilities).status()).toBe(200);
    const panel = page.getByRole('region', { name: 'Tra cứu đăng ký kinh doanh', exact: true });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('note')).toContainText('chưa được xác nhận');
    expect(lookupCount).toBe(0);
    await test.step('actual local gateway/BFF responses render without changing company data', async () => {
      const industryResponse = page.waitForResponse(item => item.url().includes('/api/bff/admin/tax-lookup/industries/'), { timeout: 90_000 });
      await panel.getByRole('button', { name: 'Tra cứu ngành nghề', exact: true }).click();
      const response = await industryResponse; expect(response.status()).toBe(200);
      const industries = await response.json();
      expect(industries.length).toBeGreaterThan(0);
      await expect(panel.locator('tbody tr')).toHaveCount(industries.length);
      await expect(panel.locator('tbody tr').first()).toContainText(industries[0].name);
      await panel.locator('summary').click();
      await panel.locator('#admin-household-code').fill('123');
      const beforeInvalid = lookupCount;
      await panel.getByRole('button', { name: 'Tra cứu hộ kinh doanh', exact: true }).click();
      await expect(panel.locator('#admin-household-code-error')).toBeVisible();
      expect(lookupCount).toBe(beforeInvalid);
      await panel.locator('#admin-household-code').fill('000000000000');
      const householdResponse = page.waitForResponse(item => item.url().includes('/api/bff/admin/tax-lookup/household-business/000000000000'), { timeout: 90_000 });
      await panel.getByRole('button', { name: 'Tra cứu hộ kinh doanh', exact: true }).click();
      const household = await householdResponse; expect(household.status()).toBe(200);
      const value = await household.json();
      await expect(panel.locator('.admin-household-result')).toContainText(value.name);
      await expect(panel.locator('.admin-household-result')).toContainText(value.code);
      await panel.screenshot({ path: info.outputPath('business-lookups-desktop.png') });
      await page.setViewportSize({ width: 375, height: 812 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await panel.screenshot({ path: info.outputPath('business-lookups-mobile.png') });
      await page.setViewportSize({ width: 1280, height: 900 });
      await panel.locator('#admin-household-code').fill('000000000001');
      await expect(panel.locator('.admin-household-result')).toHaveCount(0);
      const after = await page.request.get('/api/bff/admin/companies/' + company.id);
      expect(after.status()).toBe(200);
      expect((await after.json()).verificationStatus).toBe(company.verificationStatus);
    });
    await test.step('UI-only injected empty, loading, error, not-found and retry states', async () => {
      const industryPattern = '**/api/bff/admin/tax-lookup/industries/*';
      await page.route(industryPattern, route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
      await panel.getByRole('button', { name: 'Tra cứu ngành nghề', exact: true }).click();
      await expect(panel).toContainText('API không trả về ngành nghề');
      expect(await panel.locator('tbody tr').count()).toBe(0);
      await page.unroute(industryPattern);
      const householdPattern = '**/api/bff/admin/tax-lookup/household-business/*';
      let status = 503;
      await page.route(householdPattern, async route => {
        await new Promise(resolve => setTimeout(resolve, 2000));
        await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error: { code: status === 404 ? 'NOT_FOUND' : 'SERVICE_UNAVAILABLE', message: 'Injected UI state, not a backend result' } }) });
      });
      await panel.getByRole('button', { name: 'Tra cứu hộ kinh doanh', exact: true }).click();
      await expect(panel.getByRole('status', { name: 'Đang tra cứu…' })).toBeVisible();
      await expect(panel.getByRole('button', { name: 'Đang tra cứu…', exact: true })).toBeDisabled();
      await expect(panel.getByRole('alert')).toContainText('Không thể tra cứu lúc này');
      status = 404;
      await panel.getByRole('button', { name: 'Thử lại', exact: true }).click();
      await expect(panel.getByRole('alert')).toContainText('Không tìm thấy thông tin');
      await page.unroute(householdPattern);
      await panel.getByRole('button', { name: 'Thử lại', exact: true }).click();
      await expect(panel.locator('.admin-household-result')).toContainText('000000000001');
    });
    await page.reload();
    await expect(panel).toBeVisible();
    await expect(panel.locator('tbody tr')).toHaveCount(0);
    await expect(panel.locator('.admin-household-result')).toHaveCount(0);
    // Injected 503/404 states legitimately create failed-resource console messages.
    expect(browserErrors.filter(message => !/Failed to load resource: the server responded with a status of (503|404)/.test(message))).toEqual([]);
  } finally {
    const response = await page.request.get('/api/bff/auth/csrf');
    if (response.ok()) {
      const value = await response.json();
      await page.request.post('/api/bff/auth/logout', { data: {}, headers: { Origin: origin, 'X-CSRF-Token': value.csrfToken } });
    }
  }
});
