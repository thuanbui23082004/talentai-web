import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('isolated local backend: real tables, persisted account actions and moderation history', async ({ page }, info) => {
  test.setTimeout(360_000);
  const privateFile = process.env.TALENTAI_ADMIN_ENV_FILE;
  const fixtureFile = process.env.TALENTAI_ADMIN_FIXTURE_FILE;
  test.skip(!privateFile || !fixtureFile, 'Requires private credentials and an explicitly isolated fixture manifest.');
  expect(process.env.TALENTAI_FRONTEND_URL).toBe('http://localhost:3100');
  const fixture = JSON.parse(readFileSync(fixtureFile!, 'utf8')) as { isolatedOnly: boolean; marker: string; candidateId: string; candidateEmail: string; companyId: string; jobs: { approve: string; hide: string; delete: string } };
  expect(fixture.isolatedOnly).toBe(true);
  const values = Object.fromEntries(readFileSync(privateFile!, 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  const login = await page.request.post('/api/bff/auth/login', { data: { email: values.ADMIN_DEV_EMAIL, password: values.ADMIN_DEV_PASSWORD, role: 'admin' }, headers: { Origin: 'http://localhost:3100' } });
  if (login.status() !== 200) throw new Error('Private local login failed; credentials withheld.');
  // Forward every request unchanged. Delay only to respect the real Gateway rate limit.
  await page.route('**/api/bff/**', async route => { await new Promise(resolve => setTimeout(resolve, 2500)); await route.continue(); });
  const userPath = '/api/bff/admin/users/' + fixture.candidateId;
  let locked = false;
  const responseFor = (path: string, method = 'GET') => page.waitForResponse(response => new URL(response.url()).pathname === path && response.request().method() === method, { timeout: 90_000 });
  try {
    let response = responseFor('/api/bff/admin/users');
    await page.goto('/admin/users'); expect((await response).status()).toBe(200);
    await expect(page.locator('.admin-users-table tbody tr').first()).toBeVisible();
    response = responseFor('/api/bff/admin/users');
    await page.locator('#admin-user-search').fill(fixture.candidateEmail); expect((await response).status()).toBe(200);
    await expect(page.locator('.admin-users-table')).toContainText(fixture.candidateEmail);
    response = responseFor(userPath); await page.goto('/admin/users/' + fixture.candidateId); expect((await response).status()).toBe(200);
    for (const action of ['lock', 'unlock'] as const) {
      await page.getByRole('button', { name: action === 'lock' ? 'Khóa tài khoản' : 'Mở khóa tài khoản', exact: true }).click();
      await page.locator('#admin-action-reason').fill('Kiểm thử trình duyệt local: ' + action);
      await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
      response = responseFor(userPath + '/' + action, 'POST');
      await page.getByRole('button', { name: action === 'lock' ? 'Xác nhận khóa' : 'Xác nhận mở khóa', exact: true }).click();
      expect((await response).status()).toBe(200); locked = action === 'lock';
      await expect(page.locator('.admin-access-panel')).toHaveCount(0);
      response = responseFor(userPath); await page.reload(); expect((await response).status()).toBe(200);
      await expect(page.getByRole('button', { name: action === 'lock' ? 'Mở khóa tài khoản' : 'Khóa tài khoản', exact: true })).toBeEnabled();
    }
    await expect(page.locator('.admin-user-history')).toContainText('Kiểm thử trình duyệt local: unlock');
    await page.screenshot({ path: info.outputPath('real-user-detail.png'), fullPage: true });
    response = responseFor('/api/bff/admin/jobs'); await page.goto('/admin/jobs'); expect((await response).status()).toBe(200);
    await expect(page.locator('.admin-jobs-table tbody tr').first()).toBeVisible();
    response = responseFor('/api/bff/admin/jobs'); await page.locator('#admin-job-search').fill(fixture.marker); expect((await response).status()).toBe(200);
    await expect(page.locator('.admin-jobs-table tbody tr')).toHaveCount(3);
    await expect(page.locator('.admin-jobs-table')).not.toContainText('Tin thử delete');
    await page.screenshot({ path: info.outputPath('real-jobs-list.png'), fullPage: true });
    response = responseFor('/api/bff/admin/jobs/' + fixture.jobs.approve); await page.goto('/admin/jobs/' + fixture.jobs.approve); expect((await response).status()).toBe(200);
    await expect(page.locator('.admin-main')).toContainText('Lịch sử kiểm duyệt');
    await expect(page.getByRole('button', { name: 'Duyệt tin', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ẩn tin', exact: true })).toBeEnabled();
    await page.screenshot({ path: info.outputPath('real-job-detail.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: info.outputPath('real-job-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    response = responseFor('/api/bff/admin/companies/' + fixture.companyId); await page.goto('/admin/companies/' + fixture.companyId); expect((await response).status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Đình chỉ doanh nghiệp', exact: true })).toBeEnabled();
    response = responseFor('/api/bff/admin/stats/overview'); await page.goto('/admin/dashboard'); expect((await response).status()).toBe(200);
    await expect(page.locator('.admin-main h1')).toBeVisible();
  } finally {
    const csrf = await page.request.get('/api/bff/auth/csrf');
    if (csrf.ok()) {
      const headers = { Origin: 'http://localhost:3100', 'X-CSRF-Token': (await csrf.json()).csrfToken };
      if (locked) expect((await page.request.post(userPath + '/unlock', { headers, data: { note: 'Khôi phục tài khoản test sau kiểm thử trình duyệt' } })).status()).toBe(200);
      await page.request.post('/api/bff/auth/logout', { headers });
    }
  }
});

