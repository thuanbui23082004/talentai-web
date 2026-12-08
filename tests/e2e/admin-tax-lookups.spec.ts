import { expect, test } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== '1', 'Requires the isolated auth upstream and mock company data.');
test.setTimeout(120_000);

let closeAuthServer: (() => Promise<void>) | undefined;
test.beforeAll(async () => { closeAuthServer = await startSubscriptionAuthServer({ role: 'ADMIN' }); });
test.afterAll(async () => { await closeAuthServer?.(); });

test('Admin household lookup requires exactly 12 digits before sending a request', async ({ page }, info) => {
  const login = await page.request.post('/api/bff/auth/login', {
    data: { email: 'admin@example.test', password: 'TalentAI2026!', role: 'admin' },
  });
  expect(login.status()).toBe(200);
  await page.goto('/admin/companies/00000000-0000-4000-8000-000000004000');
  const panel = page.getByRole('region', { name: 'Tra cứu đăng ký kinh doanh', exact: true });
  await expect(panel).toBeVisible();
  await panel.locator('summary').click();
  const input = panel.getByLabel('Mã số thuế / mã hộ kinh doanh', { exact: true });
  const submit = panel.getByRole('button', { name: 'Tra cứu hộ kinh doanh', exact: true });
  let lookups = 0;
  page.on('request', request => { if (request.url().includes('/admin/tax-lookup/household-business/')) lookups++; });

  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const code of ['0000000000', '00000000000', '0000000000000']) {
      await input.fill(code);
      const before = lookups;
      await submit.click();
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      await expect(panel.getByRole('alert')).toHaveText('Mã hộ kinh doanh phải gồm đúng 12 chữ số.');
      expect(lookups).toBe(before);
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await panel.screenshot({ path: info.outputPath(`household-validation-${width}.png`) });

    await input.fill(' 000 000 000 000 ');
    const response = page.waitForResponse(item => new URL(item.url()).pathname === '/api/bff/admin/tax-lookup/household-business/000000000000');
    await submit.click();
    expect((await response).status()).toBe(200);
    await expect(panel.locator('.admin-household-result')).toContainText('000000000000');
    await expect(input).toHaveAttribute('aria-invalid', 'false');
    await expect(panel.locator('#admin-household-code-error')).toHaveCount(0);
  }
});
