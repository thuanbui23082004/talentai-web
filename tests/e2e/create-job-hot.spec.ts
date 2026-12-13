import { test, expect, type Page } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== '1', 'Requires isolated auth and mock company data.');
test.setTimeout(240000);
let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { closeAuth = await startSubscriptionAuthServer({ isolateAccounts: true }); });
test.afterAll(async () => { await closeAuth?.(); });

async function setup(page: Page) {
  const registration = await page.request.post('/api/bff/auth/register', { data: { email: `hot-form-${crypto.randomUUID()}@example.test`, password: 'TalentAI2026!', fullName: 'Nhà tuyển dụng kiểm thử', role: 'recruiter', acceptedPrivacyPolicy: true } });
  expect(registration.status()).toBe(201);
  const session = await registration.json();
  const catalogs = await (await page.request.get('/api/bff/recruiter/company/catalogs')).json();
  const company = await page.request.post('/api/bff/recruiter/company', { headers: { 'X-CSRF-Token': session.csrfToken }, data: { name: 'Công ty kiểm thử tin HOT', taxCode: String(Date.now()).slice(-10), description: 'Doanh nghiệp thử nghiệm form tuyển dụng.', industryIds: [catalogs.industries[0].id], city: catalogs.locations[0].name } });
  expect(company.status()).toBe(201);
}
const paid = { plan: { code: 'PRO', name: 'Gói Pro' }, status: 'ACTIVE', startedAt: '2026-01-01T00:00:00Z', expiresAt: '2099-01-01T00:00:00Z', quotas: { HOT_POSTS: { limit: 50, used: 3, remaining: 47 } } };

for (const width of [1280, 375]) {
  test(`HOT option shows quota, upgrade popup and retry without losing inputs at ${width}px`, async ({ page }, info) => {
    await setup(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.route('**/api/bff/notifications/stream', route => route.abort());
    let mode: 'paid' | 'free' | 'empty' | 'error' = 'paid';
    await page.route('**/api/bff/subscriptions/me', route => route.fulfill({ status: mode === 'error' ? 503 : 200, contentType: 'application/json', body: JSON.stringify(mode === 'paid' ? paid : mode === 'empty' ? { ...paid, quotas: { HOT_POSTS: { limit: 50, used: 50, remaining: 0 } } } : mode === 'free' ? { ...paid, plan: { code: 'FREE' }, quotas: {} } : { error: { code: 'SERVICE_UNAVAILABLE' } }) }));
    await page.goto('/recruiter/jobs/new', { waitUntil: 'domcontentloaded' });
    const card = page.locator('.hot-post-option');
    await expect(card).toContainText('47', { timeout: 60000 });
    const title = page.locator('#job-title');
    await title.fill('Tin tuyển dụng vẫn giữ nội dung');
    const selection = card.getByRole('checkbox');
    await selection.check();
    await expect(selection).toBeChecked();
    await selection.uncheck();
    await page.screenshot({ path: info.outputPath(`hot-paid-${width}.png`) });
    mode = 'free';
    // Reload to exercise the free-plan state, then verify opening its popup retains inputs.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await title.fill('Tin tuyển dụng vẫn giữ nội dung');
    await card.getByRole('button', { name: 'Mua gói tin HOT', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Mua gói để đăng tin HOT' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Xem gói dịch vụ' })).toHaveAttribute('href', '/recruiter/pricing');
    await expect(dialog.getByRole('link', { name: 'Xem gói dịch vụ' })).toHaveAttribute('target', '_blank');
    await expect(dialog.getByRole('link', { name: 'Xem gói dịch vụ' })).toHaveCSS('color', 'rgb(255, 255, 255)');
    await page.screenshot({ path: info.outputPath(`hot-upgrade-${width}.png`) });
    await dialog.getByRole('button', { name: 'Để sau' }).click();
    await expect(title).toHaveValue('Tin tuyển dụng vẫn giữ nội dung');
    mode = 'empty'; await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(card).toContainText('đã dùng hết lượt');
    mode = 'error'; await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(card.getByRole('alert')).toContainText('Chưa kiểm tra được');
    mode = 'paid'; await card.getByRole('button', { name: 'Kiểm tra lại' }).click();
    await expect(card.getByRole('checkbox')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
