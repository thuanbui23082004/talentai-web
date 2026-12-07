import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

function configuration() {
  expect(process.env.TALENTAI_FRONTEND_URL).toBe('http://localhost:3100');
  expect(readFileSync('.env.local', 'utf8')).toMatch(/^BACKEND_API_URL=http:\/\/localhost:8000\/api\/v1\r?$/m);
  const fixture = JSON.parse(readFileSync(process.env.TALENTAI_ADMIN_FIXTURE_FILE!, 'utf8')) as { isolatedOnly: boolean };
  expect(fixture.isolatedOnly).toBe(true);
  const values = Object.fromEntries(readFileSync(process.env.TALENTAI_ADMIN_ENV_FILE!, 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#') && line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  return values;
}
async function login(page: Page) {
  const values = configuration();
  const response = await page.request.post('/api/bff/auth/login', { timeout: 90000, data: { email: values.ADMIN_DEV_EMAIL, password: values.ADMIN_DEV_PASSWORD, role: 'admin' }, headers: { Origin: 'http://localhost:3100' } });
  expect(response.status(), 'Private local Admin login; credentials withheld').toBe(200);
}
async function logout(page: Page) {
  const response = await page.request.get('/api/bff/auth/csrf');
  if (response.ok()) {
    const value = await response.json();
    await page.request.post('/api/bff/auth/logout', { data: {}, headers: { Origin: 'http://localhost:3100', 'X-CSRF-Token': value.csrfToken } });
  }
}
const responseFor = (page: Page, path: string) => page.waitForResponse(response => new URL(response.url()).pathname === path, { timeout: 90000 });

test('real Gateway monitoring and statistics render scoped data independently', async ({ page }, info) => {
  test.setTimeout(420000); await login(page);
  try {
    let response = responseFor(page, '/api/bff/admin/monitoring/health');
    await page.goto('/admin/monitoring', { waitUntil: 'domcontentloaded' });
    const healthResponse = await response; expect(healthResponse.status()).toBe(200);
    const health = await healthResponse.json(); expect(health.services).toHaveLength(2);
    const panel = page.getByRole('region', { name: 'Trạng thái kết nối thực tế' });
    await expect(panel).toContainText('API Gateway'); await expect(panel).toContainText('UP · Đang hoạt động');
    await expect(page.locator('.admin-main')).toContainText('Chưa có health từng microservice');
    await page.screenshot({ path: info.outputPath('gateway-health-real-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('gateway-health-real-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    const snapshotResponse = responseFor(page, '/api/bff/admin/stats/breakdown'), metricsResponse = responseFor(page, '/api/bff/admin/stats/system-metrics');
    await page.goto('/admin/statistics', { waitUntil: 'domcontentloaded' });
    const snapshot = await snapshotResponse; expect(snapshot.status()).toBe(200); const data = await snapshot.json(); expect(data.unavailableSections).toEqual([]);
    const metrics = await metricsResponse; expect(metrics.status()).toBe(200); expect((await metrics.json()).source).toBe('gateway');
    const section = page.getByRole('region', { name: 'Tổng quan hiện tại', exact: true });
    await expect(page.getByRole('region', { name: 'Tổng quan hiện tại', exact: true })).toHaveCount(1);
    await expect(section.getByRole('article')).toHaveCount(3);
    await expect(page.locator('.admin-statistics-industry-details > summary')).toHaveText('Doanh nghiệp theo ngành nghề');
    for (const card of await section.getByRole('article').all()) {
      const details = card.locator('details');
      await expect(details).not.toHaveAttribute('open', '');
      await details.locator('summary').click();
      await expect(details).toHaveAttribute('open', '');
    }
    const total = section.getByRole('article', { name: 'Tổng tài khoản', exact: true }).locator(':scope > strong');
    await expect(total).toHaveText(new Intl.NumberFormat('vi').format(data.users.total));
    await expect(page.locator('.admin-main')).toContainText('Số liệu của cổng dịch vụ');
    await expect(page.locator('#statistics-applications, #statistics-industries, #statistics-recruitment')).toHaveCount(0);
    for (const interval of ['week', 'month']) {
      const seriesResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/api/bff/admin/stats/timeseries' && new URL(r.url()).searchParams.get('interval') === interval);
      await page.locator('#statistics-interval').selectOption(interval); expect((await seriesResponse).status()).toBe(200);
    }
    await page.screenshot({ path: info.outputPath('status-breakdown-real-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('status-breakdown-real-mobile.png'), fullPage: true });
    // Reload repeats both existing overview and count-only breakdown. Allow the
    // verified Gateway100/min window to reset; do not alter application limits.
    await page.waitForTimeout(60000);
    response = responseFor(page, '/api/bff/admin/stats/breakdown'); await page.reload({ waitUntil: 'domcontentloaded' });
    expect((await response).status()).toBe(200); await expect(total).toHaveText(new Intl.NumberFormat('vi').format(data.users.total));
  } finally { await logout(page); }
});

test('real catalog details, industry filter and Jobs location hierarchy', async ({ page }, info) => {
  test.setTimeout(420000);
  // The isolated Gateway enforces 100 API requests/minute. The preceding test
  // reloads a 25-count snapshot; respect its window instead of disabling limits.
  await page.waitForTimeout(60000); await login(page);
  try {
    await page.goto('/admin/catalog', { waitUntil: 'domcontentloaded' });
    for (const [kind, label] of [['industries', 'Ngành nghề'], ['positions', 'Vị trí việc làm'], ['skills', 'Kỹ năng'], ['locations', 'Địa điểm']]) {
      if (kind !== 'industries') await page.getByRole('button', { name: label, exact: true }).click();
      const table = page.getByRole('table', { name: 'Danh sách danh mục', exact: true });
      await expect(table.locator('tbody tr').first()).toBeVisible();
      const list = await page.request.get('/api/bff/admin/catalog/' + kind + '?page=1&pageSize=1'); expect(list.status()).toBe(200); const item = (await list.json()).items[0]; expect(item).toBeTruthy();
      await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill(item.name);
      const detailResponse = responseFor(page, '/api/bff/admin/catalog/' + kind + '/' + item.id);
      await table.locator('tbody tr').filter({ hasText: item.name }).first().getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
      const detail = await detailResponse; expect(detail.status()).toBe(200);
      await expect(page.getByRole('region', { name: 'Chi tiết danh mục', exact: true })).toContainText(item.name);
      await page.getByRole('button', { name: 'Đóng chi tiết', exact: true }).click(); await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill('');
      if (kind === 'positions') {
        const filter = page.locator('#catalog-industry-filter'), options = await filter.locator('option').allTextContents(); expect(options.length).toBeGreaterThan(1);
        const linked = (await (await page.request.get('/api/bff/admin/catalog/positions?page=1&pageSize=100')).json()).items.find((row: { industryId?: string }) => row.industryId);
        if (linked) { await filter.selectOption(linked.industryId); await expect(table).toContainText(linked.industryName); await filter.selectOption(''); }
      }
    }
    const hierarchy = page.getByRole('region', { name: 'Địa giới hành chính dùng cho tin tuyển dụng', exact: true });
    await expect(hierarchy.getByRole('table', { name: 'Địa giới hành chính' })).toBeVisible();
    const childrenResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/api/bff/admin/catalog/administrative-locations' && new URL(r.url()).searchParams.has('parentId'));
    await hierarchy.getByRole('button', { name: 'Xem cấp con', exact: true }).first().click();
    const child = await childrenResponse; expect(child.status()).toBe(200); await expect(hierarchy).toContainText('Đang xem địa điểm trực thuộc');
    await hierarchy.getByRole('searchbox').fill('NO_MATCH_EXPANSION'); await expect(hierarchy).toContainText('Không có địa điểm phù hợp');
    await hierarchy.getByRole('button', { name: 'Về cấp gốc', exact: true }).click();
    await expect(hierarchy.getByRole('button', { name: 'Xem cấp con', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thêm danh mục', exact: true })).toBeDisabled();
    await page.setViewportSize({ width: 375, height: 812 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('catalog-hierarchy-real-mobile.png'), fullPage: true });
  } finally { await logout(page); }
});

test('UI-only injected empty/error/loading and retry do not replace successful real data', async ({ page }) => {
  test.setTimeout(300000); await page.waitForTimeout(60000); await login(page);
  try {
    await page.route('**/api/bff/admin/monitoring/health', async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue(); });
    await page.goto('/admin/monitoring', { waitUntil: 'domcontentloaded' });
    const panel = page.getByRole('region', { name: 'Trạng thái kết nối thực tế' }); await expect(panel.locator('.admin-skeleton')).toBeVisible(); await expect(panel).toContainText('API Gateway');
    const pattern = '**/api/bff/admin/monitoring/health';
    await page.unroute(pattern);
    await page.route(pattern, async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'SERVICE_UNAVAILABLE' } }) }); });
    await panel.getByRole('button', { name: 'Kiểm tra lại', exact: true }).click();
    await expect(panel.getByRole('alert')).toBeVisible(); await expect(panel).not.toContainText('API Gateway');
    await page.unroute(pattern); await panel.getByRole('button', { name: 'Thử lại', exact: true }).click(); await expect(panel).toContainText('API Gateway');
    await page.goto('/admin/catalog', { waitUntil: 'domcontentloaded' }); await page.getByRole('button', { name: 'Địa điểm', exact: true }).click();
    const hierarchy = page.getByRole('region', { name: 'Địa giới hành chính dùng cho tin tuyển dụng' }); await expect(hierarchy).toContainText('Xem cấp con');
    const locations = '**/api/bff/admin/catalog/administrative-locations';
    await page.route(locations, async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ source: 'jobs-administrative-locations', items: [] }) }); });
    await hierarchy.getByRole('button', { name: 'Làm mới địa giới', exact: true }).click(); await expect(hierarchy).toContainText('Không có địa điểm phù hợp');
    await page.unroute(locations); await hierarchy.getByRole('button', { name: 'Làm mới địa giới', exact: true }).click(); await expect(hierarchy).toContainText('Xem cấp con');
  } finally { await logout(page); }
});

test('real deleted-job read-only filter, counters and ADMIN account filter', async ({page},info)=>{
  test.setTimeout(300000);await page.waitForTimeout(60000);await login(page);
  const fixture=JSON.parse(readFileSync(process.env.TALENTAI_ADMIN_FIXTURE_FILE!,'utf8')) as {jobs:{delete:string}};
  try {
    await page.goto('/admin/jobs',{waitUntil:'domcontentloaded'});
    const filtered=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/bff/admin/jobs'&&new URL(r.url()).searchParams.get('includeDeleted')==='true');
    await page.getByRole('checkbox',{name:'Bao gồm tin đã xóa mềm',exact:true}).check();
    const response=await filtered;expect(response.status()).toBe(200);const data=await response.json();expect(data.items.some((row:{isDeleted?:boolean})=>row.isDeleted)).toBe(true);
    const detailResponse=responseFor(page,'/api/bff/admin/jobs/'+fixture.jobs.delete);
    await page.goto('/admin/jobs/'+fixture.jobs.delete,{waitUntil:'domcontentloaded'});const detail=await detailResponse;expect(detail.status()).toBe(200);const job=await detail.json();expect(job.isDeleted).toBe(true);expect(job.availableActions).toEqual([]);
    await expect(page.getByRole('button',{name:/^(Duyệt tin|Từ chối tin|Ẩn tin|Mở ẩn tin|Xóa tin)$/})).toHaveCount(0);
    await expect(page.locator('.admin-main')).toContainText('Lượt xem');await expect(page.locator('.admin-main')).toContainText('Hồ sơ ứng tuyển');
    expect(job.stats.viewCount).toBeGreaterThanOrEqual(0);expect(job.stats.applicationCount).toBeGreaterThanOrEqual(0);
    await page.screenshot({path:info.outputPath('deleted-job-read-only-real.png'),fullPage:true});
    await page.goto('/admin/users',{waitUntil:'domcontentloaded'});
    const users=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/bff/admin/users'&&new URL(r.url()).searchParams.get('role')==='admin');
    await page.locator('#admin-user-role').selectOption('admin');const result=await users;expect(result.status()).toBe(200);const accounts=await result.json();expect(accounts.items.length).toBeGreaterThan(0);expect(accounts.items.every((u:{roles:string[]})=>u.roles.includes('admin'))).toBe(true);
  } finally {await logout(page);}
});
