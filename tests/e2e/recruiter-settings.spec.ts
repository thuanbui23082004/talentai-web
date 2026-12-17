import { expect, test, type Page } from './recruiter-fixture';
import { z } from 'zod';
import { settingsPngBase64, settingsPdf } from '@/mocks/fixtures/settings-files';
import { mockRecruiterPassword } from '@/mocks/fixtures/recruiter-account';
import { companySchema, companyToInput } from '@/features/company/schemas/company';

async function headers(page: Page) {
  const response = await page.request.get('/api/bff/auth/csrf');
  return { 'X-CSRF-Token': z.object({ csrfToken: z.string() }).parse(await response.json()).csrfToken };
}
test('recruiter account shows login and subscription with company branding', async ({ page }, info) => {
  const company = { id: '00000000-0000-4000-8000-000000000100', name: 'Anx Technology', logoUrl: '/company-test-logo.png', verificationStatus: 'verified', createdAt: '2026-01-01T00:00:00Z' };
  await page.route('**/api/bff/recruiter/company', route => route.fulfill({ json: company }));
  await page.route('**/company-test-logo.png', route => route.fulfill({ contentType: 'image/png', body: Buffer.from(settingsPngBase64, 'base64') }));
  await page.goto('/recruiter/account');
  await expect(page.locator('#account-email')).toBeVisible();
  await expect(page.locator('.account-subscription')).toBeVisible();
  await expect(page.locator('.settings-contact, .settings-image-section')).toHaveCount(0);
  await expect(page.locator('.recruiter-user strong')).toHaveText(company.name);
  await expect(page.locator('.recruiter-user img')).toHaveAttribute('src', /company-test-logo\.png$/);
  await page.screenshot({ path: info.outputPath('account-desktop.png'), fullPage: true });
  company.logoUrl = '/missing-company-logo.png';
  await page.route('**/missing-company-logo.png', route => route.fulfill({ status: 404 }));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.reload();
  await expect(page.locator('.recruiter-user .user-avatar')).toHaveText('AT');
  await expect(page.locator('#account-password')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('account-mobile.png'), fullPage: true });
});

test('password form validates and changes the mock password without displaying it', async ({ page }) => {
  await page.goto('/recruiter/account');
  await page.getByRole('button', { name: 'Thay đổi mật khẩu', exact: true }).click();
  const panel = page.locator('.settings-password-panel');
  await panel.getByLabel('Mật khẩu hiện tại', { exact: true }).fill('WrongPassword1');
  await panel.getByLabel('Mật khẩu mới', { exact: true }).fill('ChangedPassword2026');
  await panel.getByLabel('Xác nhận mật khẩu mới', { exact: true }).fill('DifferentPassword1');
  await panel.getByRole('button', { name: 'Thay đổi mật khẩu', exact: true }).click();
  await expect(panel.getByRole('alert')).toContainText('chưa khớp');
  await panel.getByLabel('Xác nhận mật khẩu mới', { exact: true }).fill('ChangedPassword2026');
  await panel.getByRole('button', { name: 'Thay đổi mật khẩu', exact: true }).click();
  await expect(page.locator('.ui-toast').filter({ hasText: 'Mật khẩu hiện tại không đúng.' }).last()).toBeVisible();
  await panel.getByLabel('Mật khẩu hiện tại', { exact: true }).fill(mockRecruiterPassword);
  try {
    await panel.getByRole('button', { name: 'Thay đổi mật khẩu', exact: true }).click();
    await expect(page.locator('.ui-toast').filter({ hasText: 'Đã thay đổi mật khẩu.' }).last()).toBeVisible();
    await expect(panel.getByLabel('Mật khẩu mới', { exact: true })).toHaveValue('');
    await expect(page.locator('#account-password')).toHaveAttribute('type', 'password');
  } finally {
    await page.request.post('/api/bff/auth/change-password', { headers: await headers(page), data: { currentPassword: 'ChangedPassword2026', newPassword: mockRecruiterPassword, confirmPassword: mockRecruiterPassword } });
  }
});

test('company profile saves edited fields together, logo and verification documents persist', async ({ page }, info) => {
  await page.goto('/recruiter/company');
  await expect(page.getByLabel('Tên công ty', { exact: true })).toBeVisible({ timeout: 30000 });
  const original = companySchema.parse(await (await page.request.get('/api/bff/recruiter/company')).json());
  try {
    // The profile editor saves the company details and introduction together.
    await page.getByLabel('Tên công ty', { exact: true }).fill('Công ty Sao Mai Cập Nhật');
    await page.getByLabel('Giới thiệu doanh nghiệp', { exact: true }).fill('Giới thiệu được cập nhật cùng hồ sơ.');
    const main = page.locator('.settings-company-main');
    await main.getByRole('button', { name: 'Cập nhật thông tin', exact: true }).click();
    await expect(page.locator('.ui-toast').filter({ hasText: 'Đã cập nhật thông tin.' }).last()).toBeVisible();
    const result = companySchema.parse(await (await page.request.get('/api/bff/recruiter/company')).json());
    expect(result.name).toBe('Công ty Sao Mai Cập Nhật'); expect(result.description).toBe('Giới thiệu được cập nhật cùng hồ sơ.'); expect(result.taxCode).toBe(original.taxCode);
    await page.locator('.settings-image-section input[type="file"]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(settingsPngBase64, 'base64') });
    await expect(page.locator('.settings-image-preview img')).toBeVisible();
    await page.locator('.settings-documents input[type="file"]').setInputFiles({ name: 'license.pdf', mimeType: 'application/pdf', buffer: Buffer.from(settingsPdf) });
    await expect(page.locator('.ui-toast').filter({ hasText: 'Đã gửi hồ sơ xác thực.' }).last()).toBeVisible();
    await expect(page.locator('.settings-section-heading .settings-status')).toContainText('Đang chờ duyệt');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath('company-desktop.png'), fullPage: true });
    await page.reload();
    await expect(page.locator('.settings-section-heading .settings-status')).toContainText('Đang chờ duyệt');
    await expect(page.locator('.settings-image-preview img')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xóa ảnh', exact: true })).toHaveCount(0);
  } finally {
    await page.request.put('/api/bff/recruiter/company', { headers: await headers(page), data: companyToInput(original) });
  }
});

test('company failures keep form edits, empty company and both tabs fit mobile', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/recruiter/company');
  await expect(page.getByLabel('Tên công ty', { exact: true })).toBeVisible({ timeout: 30000 });
  await page.getByLabel('Tên công ty', { exact: true }).fill('Chưa lưu khi lỗi');
  await page.route('**/api/bff/recruiter/company', route => route.request().method() === 'PUT' ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL_ERROR' } }) }) : route.continue());
  await page.locator('.settings-company-main').getByRole('button', { name: 'Cập nhật thông tin', exact: true }).click();
  await expect(page.locator('.ui-toast').filter({ hasText: 'Không thể thực hiện' }).last()).toBeVisible();
  await expect(page.getByLabel('Tên công ty', { exact: true })).toHaveValue('Chưa lưu khi lỗi');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('company-mobile.png'), fullPage: true });
  await page.locator('.settings-tabs').getByRole('link', { name: 'Thông tin tài khoản', exact: true }).click();
  await expect(page.locator('#account-email')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('account-mobile.png'), fullPage: true });
  await page.unroute('**/api/bff/recruiter/company');
  await page.route('**/api/bff/recruiter/company', route => route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: { code: 'NOT_FOUND' } }) }));
  await page.goto('/recruiter/company');
  await expect(page.getByText('Chưa có thông tin công ty', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo thông tin công ty', exact: true })).toBeVisible();
});

test('loading errors offer a working retry', async ({ page }) => {
  let fail = true;
  await page.route('**/api/bff/me', route => fail ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL_ERROR' } }) }) : route.continue());
  await page.goto('/recruiter/account');
  await expect(page.locator('.settings-load-error')).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('#account-email')).toBeVisible();
});
