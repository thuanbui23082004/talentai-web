import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

function localCredentials() {
  const path = process.env.TALENTAI_ADMIN_ENV_FILE;
  if (!path) throw new Error('Set TALENTAI_ADMIN_ENV_FILE to the private backend .env.admin.local path.');
  const entries = Object.fromEntries(readFileSync(path, 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  if (!entries.ADMIN_DEV_EMAIL || !entries.ADMIN_DEV_PASSWORD) throw new Error('Missing local admin credentials.');
  return entries;
}

// Keep local gateway's 100 requests/minute limit intact. One BFF read may call several services.
test.beforeEach(async ({ page }) => {
  let nextRequest = Date.now();
  await page.route('**/api/bff/**', async route => {
    const start = Math.max(Date.now(), nextRequest);
    nextRequest = start + 3000;
    await new Promise(resolve => setTimeout(resolve, Math.max(0, start - Date.now())));
    await route.continue();
  });
});

test('real admin login, screens, position CRUD persistence and mobile layout', async ({ page }, info) => {
  const credentials = localCredentials();
  await page.goto('/admin/login');
  try {
    await page.getByLabel('Email', { exact: true }).filter({ visible: true }).fill(credentials.ADMIN_DEV_EMAIL);
    try { await page.getByLabel('Mật khẩu', { exact: true }).filter({ visible: true }).fill(credentials.ADMIN_DEV_PASSWORD); }
    catch { throw new Error('Admin password input could not be filled.'); }
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
  } finally {
    // Playwright also writes an ARIA error-context when traces/screenshots are off.
    // Clear controlled form values before that failure artifact can be captured.
    if (page.url().includes('/admin/login')) {
      await page.getByLabel('Mật khẩu', { exact: true }).filter({ visible: true }).fill('').catch(() => undefined);
      await page.getByLabel('Email', { exact: true }).filter({ visible: true }).fill('').catch(() => undefined);
    }
  }
  await expect(page.locator('.admin-cards')).toBeVisible();
  const status = await page.request.get('/api/bff/admin/integration');
  expect(status.status()).toBe(200);
  expect((await status.json()).orders).toBe('real');
  await page.screenshot({ path: info.outputPath('dashboard-desktop.png'), fullPage: true });

  await test.step('companies and actual detail', async () => {
    await page.goto('/admin/companies');
    await expect(page.getByRole('heading', { name: 'Quản lý doanh nghiệp', exact: true })).toBeVisible();
    await expect(page.locator('.admin-user-summary strong')).not.toHaveText('—');
    const link = page.locator('.admin-companies-table tbody tr').first().getByRole('link', { name: 'Xem chi tiết', exact: true });
    if (await link.count()) {
      await link.click();
      await expect(page.getByRole('heading', { name: 'Thông tin doanh nghiệp', exact: true })).toBeVisible();
    }
  });
  await test.step('report list uses the real violation report adapter', async () => {
    const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/violation-reports?') && item.request().method() === 'GET');
    await page.goto('/admin/reports');
    expect((await response).status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Báo cáo người dùng', exact: true })).toBeVisible();
  });
  await test.step('users and jobs use real adapters without demo fallback', async () => {
    for (const route of ['users', 'jobs']) {
      const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/' + route + '?') && item.request().method() === 'GET');
      await page.goto('/admin/' + route);
      const result = await response;
      expect([200, 404, 503]).toContain(result.status());
      await expect(page.locator('.admin-main h1')).toBeVisible();
      if (result.status() !== 200) {
        await expect(page.locator('.admin-main tbody tr')).toHaveCount(0);
        await expect(page.locator('.admin-main [role=alert]')).toBeVisible();
        test.info().annotations.push({ type: 'BLOCKED_LOCAL_VERSION', description: route + ': gateway returned ' + result.status() });
      }
    }
  });
  await test.step('payment orders are real and read-only', async () => {
    const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/orders?'));
    await page.goto('/admin/payments');
    expect((await response).status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Quản lý đơn hàng', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xác nhận đối soát', exact: true })).toHaveCount(0);
  });
  await test.step('position create/update/delete survives full reloads', async () => {
    const name = 'Browser Integration ' + randomUUID().slice(0, 8);
    await page.goto('/admin/catalog');
    await page.getByRole('button', { name: 'Vị trí việc làm', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Thêm danh mục', exact: true })).toBeEnabled();
    let id: string | undefined;
    try {
      await page.getByRole('button', { name: 'Thêm danh mục', exact: true }).click();
      await page.getByLabel('Tên danh mục', { exact: true }).fill(name);
      const created = page.waitForResponse(item => item.url().endsWith('/api/bff/admin/catalog/positions') && item.request().method() === 'POST');
      await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
      const response = await created; expect(response.status()).toBe(201); id = (await response.json()).id;
      await page.reload();
      await page.getByRole('button', { name: 'Vị trí việc làm', exact: true }).click();
      await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill(name);
      const row = page.locator('.admin-users-table tbody tr').filter({ hasText: name });
      await expect(row).toHaveCount(1);
      await row.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
      await page.getByLabel('Tên danh mục', { exact: true }).fill(name + ' updated');
      const updated = page.waitForResponse(item => item.url().endsWith('/api/bff/admin/catalog/positions/' + id) && item.request().method() === 'PUT');
      await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click(); expect((await updated).status()).toBe(200);
      await page.reload();
      await page.getByRole('button', { name: 'Vị trí việc làm', exact: true }).click();
      await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill(name);
      await expect(page.locator('.admin-users-table tbody tr').filter({ hasText: name + ' updated' })).toHaveCount(1);
      await page.screenshot({ path: info.outputPath('catalog-desktop.png'), fullPage: true });
      await page.setViewportSize({ width: 375, height: 812 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      await page.screenshot({ path: info.outputPath('catalog-mobile.png'), fullPage: true });
    } finally {
      if (id) {
        const csrf = await (await page.request.get('/api/bff/auth/csrf')).json();
        const removed = await page.request.delete('/api/bff/admin/catalog/positions/' + id, { headers: { Origin: new URL(page.url()).origin, 'X-CSRF-Token': csrf.csrfToken } });
        expect(removed.status()).toBe(204);
        await page.reload();
        await page.getByRole('button', { name: 'Vị trí việc làm', exact: true }).click();
        await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill(name);
        await expect(page.locator('.admin-users-table tbody tr').filter({ hasText: name })).toHaveCount(0);
      }
    }
  });
  const csrf = await (await page.request.get('/api/bff/auth/csrf')).json();
  expect((await page.request.post('/api/bff/auth/logout', { headers: { Origin: new URL(page.url()).origin, 'X-CSRF-Token': csrf.csrfToken } })).status()).toBe(204);
});


test('real order filters, refund reads, transactions and reload on desktop/mobile', async ({ page }, info) => {
  const credentials = localCredentials();
  const login = await page.request.post('/api/bff/auth/login', { data: { email: credentials.ADMIN_DEV_EMAIL, password: credentials.ADMIN_DEV_PASSWORD, role: 'admin' } });
  if (login.status() !== 200) throw new Error('Isolated admin API login failed.');
  await page.goto('/admin/payments');
  await expect(page.getByRole('heading', { name: 'Quản lý đơn hàng', exact: true })).toBeVisible();
  for (const status of ['CREATED', 'REFUND_PENDING', 'REFUNDED']) {
    const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/orders?') && new URL(item.url()).searchParams.get('status') === status);
    await page.getByLabel('Trạng thái', { exact: true }).selectOption(status);
    expect((await response).status()).toBe(200);
  }
  await page.getByLabel('Trạng thái', { exact: true }).selectOption('');
  await page.getByRole('button', { name: 'Yêu cầu hoàn tiền', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Yêu cầu hoàn tiền', exact: true })).toBeVisible();
  for (const status of ['PENDING', 'COMPLETED', 'MANUAL_REQUIRED', 'FAILED']) {
    const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/orders/refunds?') && new URL(item.url()).searchParams.get('status') === status);
    await page.getByLabel('Trạng thái hoàn tiền', { exact: true }).selectOption(status);
    expect((await response).status()).toBe(200);
  }
  await page.getByRole('button', { name: 'Đơn hàng', exact: true }).click();
  const rows = await page.request.get('/api/bff/admin/orders?page=1&pageSize=1');
  expect(rows.status()).toBe(200);
  const body = await rows.json();
  if (body.items.length) {
    const id = body.items[0].id;
    await page.goto('/admin/payments?orderId=' + id);
    await expect(page.getByRole('heading', { name: 'Chi tiết đơn hàng', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lịch sử hoàn tiền', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lịch sử giao dịch', exact: true })).toBeVisible();
    const history = await page.request.get(`/api/bff/admin/orders/${id}/refunds`);
    expect(history.status()).toBe(200);
    expect((await page.request.get(`/api/bff/admin/orders/${id}/transactions`)).status()).toBe(200);
    const reloadedDetail = page.waitForResponse(item => item.url().endsWith('/api/bff/admin/orders/' + id), { timeout: 90_000 });
    await page.reload();
    expect((await reloadedDetail).status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Chi tiết đơn hàng', exact: true })).toBeVisible();
    await expect(page.locator('section[aria-label="Chi tiết đơn hàng"]')).toContainText(body.items[0].orderCode);
  }
  // Capture the loaded UI, not only the successful endpoint calls or pending skeletons.
  await expect(page.locator('.admin-skeleton')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('.admin-user-metrics')).toContainText('Tổng đơn');
  await expect(page.locator('.admin-users-table tbody tr').first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('orders-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.locator('.admin-main')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath('orders-mobile.png'), fullPage: true });
});

test('UI contract simulation: refund confirmation, duplicate prevention and manual proof, no backend financial writes', async ({ page }) => {
  const credentials = localCredentials();
  const login = await page.request.post('/api/bff/auth/login', { data: { email: credentials.ADMIN_DEV_EMAIL, password: credentials.ADMIN_DEV_PASSWORD, role: 'admin' } });
  if (login.status() !== 200) throw new Error('Isolated admin API login failed.');
  const id = '10000000-0000-4000-8000-000000000010';
  const order = { id, orderCode: '1795600000000', userId: '10000000-0000-4000-8000-000000000011', itemType: 'SUBSCRIPTION', itemId: 'demo-plan', provider: 'VIETQR', amount: 100000, currency: 'VND', status: 'PAID', createdAt: '2026-11-27T10:00:00Z' };
  const refund = { id: '10000000-0000-4000-8000-000000000021', orderId: id, orderCode: order.orderCode, userId: order.userId, amount: 100000, currency: 'VND', provider: 'VIETQR', reason: 'Kiểm thử giao diện', source: 'ADMIN_API', status: 'MANUAL_REQUIRED', createdAt: order.createdAt };
  let refundPosts = 0, manualPosts = 0;
  const history: typeof refund[] = [];
  await page.route('**/api/bff/admin/orders**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    let body: unknown;
    if (request.method() === 'POST') {
      if (path.endsWith('/refund/complete-manual')) {
        manualPosts++; refund.status = 'COMPLETED'; order.status = 'REFUNDED';
        body = { ...refund, providerRefundId: request.postDataJSON().providerRefundId };
      } else if (path.endsWith('/refund')) {
        refundPosts++; await new Promise(resolve => setTimeout(resolve, 500));
        order.status = 'REFUND_PENDING'; history.push(refund); body = refund;
      } else throw new Error('Unexpected financial request in UI simulation.');
    } else if (path.endsWith('/statistics')) body = { totalRevenue: 0, totalOrders: 1, paidOrders: 0, pendingOrders: 0, cancelledOrders: 0, failedOrders: 0, refundedOrders: 0, refundPendingOrders: 1, revenueByProvider: {} };
    else if (path.endsWith('/transactions')) body = [];
    else if (path.endsWith('/refunds')) body = history;
    else if (path.endsWith('/' + id)) body = order;
    else body = { items: [order], meta: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 } };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('/admin/payments?orderId=' + id);
  const detail = page.locator('section[aria-label="Chi tiết đơn hàng"]');
  await detail.getByRole('button', { name: 'Yêu cầu hoàn tiền', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Lý do hoàn tiền').fill('Kiểm thử giao diện');
  await dialog.getByRole('button', { name: 'Xác nhận thực hiện', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Đang xử lý…' })).toBeDisabled();
  await expect(dialog).not.toBeVisible(); expect(refundPosts).toBe(1);
  await expect(detail).toContainText('Cần chuyển khoản hoàn tiền');
  await detail.getByRole('button', { name: 'Xác nhận hoàn thủ công', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Xác nhận thực hiện', exact: true })).toBeDisabled();
  await dialog.getByLabel('Mã giao dịch hoàn tiền').fill('UI-TEST-NOT-A-BANK-TRANSFER');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Xác nhận thực hiện', exact: true }).click();
  await expect(dialog).not.toBeVisible(); expect(manualPosts).toBe(1);
  await page.reload(); await expect(detail).toContainText('Đã hoàn tiền');
  await expect(detail.getByRole('button', { name: 'Yêu cầu hoàn tiền', exact: true })).toHaveCount(0);
});
