import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const userId = '10000000-0000-4000-8000-000000000002';
const jobId = '10000000-0000-4000-8000-000000000003';
const companyId = '10000000-0000-4000-8000-000000000004';
const createdAt = '2026-12-01T00:00:00Z';
test.beforeEach(async ({ page }) => {
  const file = process.env.TALENTAI_ADMIN_ENV_FILE;
  if (!file) throw new Error('Set private TALENTAI_ADMIN_ENV_FILE.');
  const values = Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  const response = await page.request.post('/api/bff/auth/login', { data: { email: values.ADMIN_DEV_EMAIL, password: values.ADMIN_DEV_PASSWORD, role: 'admin' }, headers: { Origin: 'http://localhost:3100' } });
  if (response.status() !== 200) throw new Error('Local admin login failed; credentials withheld.');
});
test.afterEach(async ({ page }) => {
  const response = await page.request.get('/api/bff/auth/csrf');
  if (response.ok()) await page.request.post('/api/bff/auth/logout', { headers: { Origin: 'http://localhost:3100', 'X-CSRF-Token': (await response.json()).csrfToken } });
});

test('local gateway version: real admin lists or explicit error, never demo fallback', async ({ page }) => {
  for (const area of ['users', 'jobs']) {
    const response = page.waitForResponse(item => item.url().includes('/api/bff/admin/' + area + '?') && item.request().method() === 'GET');
    await page.goto('/admin/' + area);
    const result = await response;
    expect([200, 404, 503]).toContain(result.status());
    await expect(page.locator('.admin-main h1')).toBeVisible();
    if (!result.ok()) {
      await expect(page.locator('.admin-main tbody tr')).toHaveCount(0);
      await expect(page.locator('.admin-main [role=alert]').first()).toBeVisible();
      test.info().annotations.push({ type: 'NOT_TESTED_NEW_API', description: area + ': local backend version returned ' + result.status() });
    }
  }
});

test('UI contract simulation only: user lock/unlock, paging and job approval/soft-delete', async ({ page }, info) => {
  // Freeze only the infrastructure reads for this explicitly labelled UI simulation.
  // No backend business writes are forwarded by the routes below.
  for (const path of ['/api/bff/admin/integration', '/api/bff/me', '/api/bff/auth/csrf']) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    const body = await response.json();
    await page.route('**' + path, route => route.fulfill({ status: 200, json: body }));
  }
  const user = { id: userId, email: 'candidate@example.test', fullName: 'UI Test Candidate', role: 'candidate', roles: ['candidate'], status: 'active', canUnlock: false, createdAt };
  const job = { id: jobId, company: { id: companyId, name: 'UI Test Company' }, title: 'UI Test Job', location: { city: 'Hà Nội' }, description: 'Test content', requirements: 'Test requirements', skills: [], status: 'pending_review', isDeleted: false, createdAt, availableActions: ['approve', 'reject', 'hide', 'lock', 'delete'], history: [] as { action: string; at: string; reason: string; actorName: string }[] };
  let lockWrites = 0, unlockWrites = 0, approveWrites = 0, deleteWrites = 0;
  const pageBody = (items: unknown[], number: number, total = items.length) => ({ items, meta: { page: number, pageSize: 10, totalItems: total, totalPages: total > 10 ? 2 : total ? 1 : 0 } });
  await page.route('**/api/bff/admin/companies**', route => route.fulfill({ json: pageBody([{ id: companyId, name: 'UI Test Company', verificationStatus: 'verified', createdAt }], 1) }));
  await page.route('**/api/bff/admin/users**', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname;
    let body: unknown;
    if (request.method() === 'POST') {
      await new Promise(resolve => setTimeout(resolve, 300));
      if (path.endsWith('/unlock')) { unlockWrites++; user.status = 'active'; user.canUnlock = false; }
      else if (path.endsWith('/lock')) { lockWrites++; user.status = 'locked'; user.canUnlock = true; }
      else throw new Error('Unexpected simulated user write');
      body = user;
    } else if (path.endsWith('/activity')) body = { items: [], meta: { totalPages: 0 } };
    else if (path.endsWith('/' + userId)) body = user;
    else body = pageBody(Number(url.searchParams.get('page') ?? 1) === 1 ? [user] : [], Number(url.searchParams.get('page') ?? 1), 11);
    await route.fulfill({ status: 200, json: body });
  });
  await page.route('**/api/bff/admin/jobs**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.method() === 'POST') {
      await new Promise(resolve => setTimeout(resolve, 300));
      if (path.endsWith('/soft-delete')) { deleteWrites++; job.isDeleted = true; job.availableActions = []; await route.fulfill({ status: 204 }); return; }
      if (path.endsWith('/approve')) { approveWrites++; job.status = 'open'; job.availableActions = ['hide', 'lock', 'delete']; job.history.push({ action: 'approve', at: createdAt, reason: 'UI approval reason', actorName: 'Test admin' }); }
      else throw new Error('Unexpected simulated job write');
    }
    await route.fulfill({ status: 200, json: path.endsWith('/' + jobId) || request.method() === 'POST' ? job : pageBody(job.isDeleted ? [] : [job], 1) });
  });
  await page.goto('/admin/users');
  await expect(page.locator('.admin-users-table')).toContainText(user.fullName);
  const nextResponse = page.waitForResponse(item => item.url().includes('/api/bff/admin/users?') && new URL(item.url()).searchParams.get('page') === '2');
  await page.getByRole('button', { name: 'Trang sau', exact: true }).click(); expect((await nextResponse).status()).toBe(200);
  await page.goto('/admin/users/' + userId);
  for (const [label, confirmation] of [['Khóa tài khoản', 'Xác nhận khóa'], ['Mở khóa tài khoản', 'Xác nhận mở khóa']]) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await page.locator('#admin-action-reason').fill('UI test reason');
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    await page.getByRole('button', { name: confirmation, exact: true }).click();
    await expect(page.locator('.admin-access-panel')).toHaveCount(0);
    await page.reload();
  }
  expect(lockWrites).toBe(1); expect(unlockWrites).toBe(1);
  await page.goto('/admin/jobs'); await expect(page.locator('.admin-jobs-table')).toContainText(job.title);
  await page.goto('/admin/jobs/' + jobId);
  await page.getByRole('button', { name: 'Duyệt tin', exact: true }).click();
  await page.locator('#admin-job-reason').fill('UI approval reason');
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.locator('.admin-access-panel')).toHaveCount(0); expect(approveWrites).toBe(1);
  await page.reload(); await expect(page.locator('.admin-main')).toContainText('UI approval reason');
  await expect(page.getByRole('button', { name: 'Duyệt tin', exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('job-detail-desktop-simulation.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.getByRole('button', { name: 'Xóa tin', exact: true }).click();
  await page.locator('#admin-job-reason').fill('UI test soft delete');
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/jobs$/); expect(deleteWrites).toBe(1);
  await expect(page.locator('.admin-jobs-table tbody tr')).toHaveCount(0);
});
