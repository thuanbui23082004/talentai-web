import { expect, test, type Page } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== '1', 'Requires isolated auth and mock business data.');
test.setTimeout(120_000);
let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { closeAuth = await startSubscriptionAuthServer({ role: 'ADMIN' }); });
test.afterAll(async () => { await closeAuth?.(); });
test.beforeEach(async ({ page }) => {
  const response = await page.request.post('/api/bff/auth/login', { data: { email: 'admin@example.test', password: 'TalentAI2026!', role: 'admin' } });
  expect(response.status()).toBe(200);
});
const userId = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
async function openDelete(page: Page, id: string, reason: string) {
  await page.goto('/admin/users/' + id);
  await page.getByRole('button', { name: 'Xóa tài khoản', exact: true }).click();
  const form = page.getByRole('region', { name: 'Xóa tài khoản', exact: true });
  await expect(form.getByLabel('Lý do', { exact: true })).toBeFocused();
  await form.getByLabel('Lý do', { exact: true }).fill(reason);
  await form.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await expect(form.getByRole('heading', { name: 'Xác nhận xóa mềm tài khoản', exact: true })).toBeFocused();
  return form;
}

test('confirms deletion once, keeps the read-only record and audit after reload at desktop and mobile widths', async ({ page }, info) => {
  for (const [width, index] of [[1280, 2002], [375, 2003]]) {
    await page.setViewportSize({ width, height: 900 });
    const id = userId(index), reason = `Kiểm thử xóa mềm tài khoản tại ${width}px`;
    await page.goto('/admin/users/' + id);
    await page.getByRole('button', { name: 'Xóa tài khoản', exact: true }).click();
    const form = page.getByRole('region', { name: 'Xóa tài khoản', exact: true });
    let writes = 0;
    const pattern = '**/api/bff/admin/users/' + id;
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(pattern, async route => {
      if (route.request().method() === 'DELETE') { writes++; await gate; }
      await route.continue();
    });
    await form.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    await expect(form.getByRole('alert')).toContainText('Vui lòng nhập lý do từ 5 đến 500 ký tự.');
    expect(writes).toBe(0);
    await form.getByLabel('Lý do', { exact: true }).fill(reason);
    await form.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    await expect(form).toContainText(reason);
    await form.getByRole('button', { name: 'Sửa lý do', exact: true }).click();
    await expect(form.getByLabel('Lý do', { exact: true })).toHaveValue(reason);
    await form.getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Xóa tài khoản', exact: true })).toBeFocused();
    expect(writes).toBe(0);
    await page.getByRole('button', { name: 'Xóa tài khoản', exact: true }).click();
    await form.getByLabel('Lý do', { exact: true }).fill(reason);
    await form.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await form.screenshot({ path: info.outputPath(`delete-confirm-${width}.png`) });
    const confirmed = page.waitForResponse(response => response.request().method() === 'DELETE' && response.url().endsWith('/' + id));
    await form.getByRole('button', { name: 'Xác nhận xóa tài khoản', exact: true }).click();
    await expect.poll(() => writes).toBe(1);
    await expect(form.getByRole('button', { name: 'Đang xử lý…', exact: true })).toBeDisabled();
    await expect(form.getByRole('button', { name: 'Hủy', exact: true })).toBeDisabled();
    await expect(page.locator('.admin-users-heading .admin-badge')).not.toHaveText('Đã xóa mềm');
    release(); expect((await confirmed).status()).toBe(204);
    await expect(page.locator('.admin-users-heading .admin-badge')).toHaveText('Đã xóa mềm');
    await expect(page.getByRole('button', { name: 'Xóa tài khoản', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Đổi vai trò', exact: true })).toHaveCount(0);
    await expect(page.locator('.admin-user-history')).toContainText('Xóa mềm tài khoản');
    await expect(page.locator('.admin-user-history')).toContainText(reason);
    expect(writes).toBe(1);
    await page.unroute(pattern);
    await page.reload();
    await expect(page.locator('.admin-users-heading .admin-badge')).toHaveText('Đã xóa mềm');
    await page.screenshot({ path: info.outputPath(`delete-readonly-${width}.png`), fullPage: true });
    await page.getByRole('link', { name: 'Về danh sách', exact: true }).click();
    await page.getByLabel('Trạng thái', { exact: true }).selectOption('deleted');
    await expect(page.locator('.admin-users-table tbody')).toContainText('Đã xóa mềm');
    await expect(page.locator(`a[href="/admin/users/${id}"]`).first()).toBeVisible();
  }
});

test('keeps the reason on business errors and uncertain outcomes, requires a status check and recovers', async ({ page }) => {
  const id = userId(2004), reason = 'Kiểm tra lỗi trước khi xóa mềm';
  const form = await openDelete(page, id, reason);
  const pattern = '**/api/bff/admin/users/' + id;
  let status = 409, writes = 0, failRead = false;
  await page.route(pattern, async route => {
    if (route.request().method() !== 'DELETE') return failRead
      ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'Injected read failure' } } })
      : route.continue();
    writes++;
    await route.fulfill({ status, json: { error: { code: status === 409 ? 'LAST_ADMIN_FORBIDDEN' : 'SERVICE_UNAVAILABLE', message: 'PRIVATE_PROVIDER_TEXT' } } });
  });
  const confirm = form.getByRole('button', { name: 'Xác nhận xóa tài khoản', exact: true });
  await confirm.click();
  await expect(form.getByRole('alert')).toContainText('Không thể xóa quản trị viên hoạt động cuối cùng.');
  await expect(form).toContainText(reason); await expect(form).not.toContainText('PRIVATE_PROVIDER_TEXT');
  await expect(confirm).toBeDisabled(); expect(writes).toBe(1);
  await form.getByRole('button', { name: 'Kiểm tra lại trạng thái', exact: true }).click();
  await expect(confirm).toBeEnabled(); status = 503;
  await confirm.click();
  await expect(form.getByRole('alert')).toContainText('Chưa xác nhận được kết quả xóa.');
  await expect(confirm).toBeDisabled(); expect(writes).toBe(2);
  await expect(page.locator('.admin-users-heading .admin-badge')).not.toHaveText('Đã xóa mềm');
  failRead = true;
  await form.getByRole('button', { name: 'Kiểm tra lại trạng thái', exact: true }).click();
  await expect(form.getByRole('alert')).toContainText('Lý do đã nhập được giữ nguyên');
  await expect(form).toContainText(reason); await expect(confirm).toBeDisabled();
  failRead = false;
  await form.getByRole('button', { name: 'Kiểm tra lại trạng thái', exact: true }).click();
  await expect(confirm).toBeEnabled(); await page.unroute(pattern);
  await confirm.click();
  await expect(page.locator('.admin-users-heading .admin-badge')).toHaveText('Đã xóa mềm');
});

test('disables deleting the signed-in account', async ({ page }) => {
  const profile = await (await page.request.get('/api/bff/me')).json();
  const id = profile.id;
  await page.route('**/api/bff/admin/users/' + id, route => route.fulfill({ json: {
    ...profile, fullName: 'Quản trị viên hiện tại', createdAt: '2026-12-08T00:00:00Z', roles: ['admin'],
  } }));
  await page.route('**/api/bff/admin/users/' + id + '/activity**', route => route.fulfill({ json: { items: [] } }));
  await page.goto('/admin/users/' + id);
  await expect(page.getByRole('button', { name: 'Xóa tài khoản', exact: true })).toBeDisabled();
  await expect(page.getByText('Bạn không thể xóa tài khoản đang đăng nhập.', { exact: true })).toBeVisible();
});
