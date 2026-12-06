import { expect, test } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';
import { mockJobs } from '@/mocks/fixtures/recruiter-jobs';
import { mockCandidateDetails } from '@/mocks/fixtures/candidate-details';
import { pdfCv } from '../support/cv-files';

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { stopAuth = await startSubscriptionAuthServer({ role: 'RECRUITER' }); });
test.afterAll(async () => { await stopAuth?.(); });

test('dashboard balances overview, navigation and detailed reports across screen sizes', async ({ page }, info) => {
  const signup = await page.request.post('/api/bff/auth/register', { data: { email: 'dashboard-review@example.test', password: 'TalentAI123!', fullName: 'Dashboard review', role: 'recruiter' } });
  expect(signup.status()).toBe(201);
  const { csrfToken } = await signup.json();
  const catalogs = await (await page.request.get('/api/bff/recruiter/company/catalogs')).json();
  const existing = await page.request.get('/api/bff/recruiter/company');
  expect((await page.request.fetch('/api/bff/recruiter/company', { method: existing.status() === 404 ? 'POST' : 'PUT', headers: { 'X-CSRF-Token': csrfToken }, data: { name: 'Dashboard review', taxCode: '0123456789', description: 'Dashboard layout test company.', industryIds: [catalogs.industries[0].id], city: catalogs.locations[0].name } })).ok()).toBe(true);
  // Layout data is explicit so this test does not depend on another test's workspace.
  const jobs = mockJobs.slice(0, 3).map(job => ({ ...job, status: 'open' as const }));
  await page.route('**/api/bff/recruiter/jobs?*', route => route.fulfill({ json: { items: jobs, meta: { page: 1, pageSize: 100, totalItems: jobs.length, totalPages: 1 } } }));
  await page.route('**/api/bff/recruiter/applications?*', route => {
    const status = new URL(route.request().url()).searchParams.get('status');
    const items = mockCandidateDetails.filter(item => !status || item.status === status).slice(0, 2);
    return route.fulfill({ json: { items, meta: { page: 1, pageSize: 2, totalItems: items.length, totalPages: 1 } } });
  });
  await page.route('**/api/bff/recruiter/applications/*/cv?*', route => route.fulfill({ contentType: 'application/pdf', body: pdfCv() }));
  await page.goto('/recruiter/dashboard');
  await expect(page.locator('.stats-cards .stat-card')).toHaveCount(4);
  await expect(page.locator('.dashboard-job-card')).toHaveCount(2);
  await expect(page.locator('.dashboard-job-card[data-job-card-variant="recruiter"]')).toHaveCount(2);
  await expect(page.locator('.dashboard-job-card').first().getByRole('heading').getByRole('link')).toHaveAttribute('href', /^\/recruiter\/jobs\//);
  await expect(page.locator('.dashboard-job-card').getByRole('button', { name: /Lưu|Ứng tuyển/ })).toHaveCount(0);
  expect(await page.locator('.dashboard-job-card [data-slot="job-card-logo"]').evaluateAll(logos => logos.every(logo => logo.scrollHeight <= logo.clientHeight + 1))).toBe(true);
  await expect(page.locator('.dashboard-candidate-table tbody tr')).toHaveCount(2);
  await expect(page.locator('.dashboard-line-chart')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tổng quan tuyển dụng', exact: true })).toHaveCount(1);
  await expect(page.locator('.stats-filters')).toBeHidden();
  await expect(page.locator('.stats-funnel')).toHaveCount(0);
  const firstCard = await page.locator('.stat-card').first().boundingBox();
  const lastCard = await page.locator('.stat-card').last().boundingBox();
  const calendar = await page.locator('.dashboard-calendar').boundingBox();
  const chart = await page.locator('.dashboard-chart-panel').boundingBox();
  expect(Math.abs(firstCard!.y - lastCard!.y)).toBeLessThan(2);
  expect(Math.abs(firstCard!.y - calendar!.y)).toBeLessThan(2);
  expect(calendar!.x).toBeGreaterThan(chart!.x + chart!.width);
  expect(calendar!.width).toBe(300);
  await expect(page.locator('.dashboard-compose')).toHaveAttribute('href', '/recruiter/jobs/new');
  await expect(page.locator('.dashboard-find-candidates')).toHaveAttribute('href', '/recruiter/candidates');
  await page.screenshot({ path: info.outputPath('dashboard-figma-desktop.png'), fullPage: true });
  await page.locator('.dashboard-advanced > summary').click();
  await expect(page.locator('.dashboard-extended-stats > span')).toHaveCount(4);
  const dashboard = await page.locator('.stats-dashboard').boundingBox();
  const reports = await page.locator('.dashboard-advanced').boundingBox();
  expect(reports!.width).toBeCloseTo(dashboard!.width, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('dashboard-reports-desktop.png'), fullPage: true });
  await page.locator('.dashboard-advanced > summary').click();
  await page.setViewportSize({ width: 1136, height: 900 });
  await page.screenshot({ path: info.outputPath('dashboard-figma-reference-width.png'), fullPage: true });
  await page.locator('.dashboard-cv-button').first().click();
  await expect(page.locator('.candidate-cv-viewer iframe')).toHaveAttribute('src', /^blob:/);
  await page.locator('.candidate-cv-viewer').getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.locator('.candidate-cv-viewer')).toHaveCount(0);
  const response = page.waitForResponse(response => response.url().includes('/api/bff/recruiter/applications?') && response.url().includes('interview'));
  await page.getByRole('button', { name: 'Đang phỏng vấn', exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.dashboard-candidate-table tbody tr').first()).toContainText('Đang phỏng vấn');
  await page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
  await expect(page.locator('.dashboard-calendar-days .chosen-day')).toHaveText('1');
  await expect(page.locator('.dashboard-calendar .stats-skeleton')).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const overflow = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
    elements: [...document.querySelectorAll<HTMLElement>('body *')].filter(element => element.getBoundingClientRect().right > window.innerWidth).slice(0, 12).map(element => ({ class: element.className, right: element.getBoundingClientRect().right, width: element.getBoundingClientRect().width })),
  }));
  expect(overflow.width, JSON.stringify(overflow.elements)).toBeLessThanOrEqual(overflow.viewport);
  await page.screenshot({ path: info.outputPath('dashboard-figma-mobile.png'), fullPage: true });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('dashboard-wide.png'), fullPage: true });
  await page.goto('/recruiter/jobs');
  await expect(page.getByRole('heading', { name: 'Quản lý tin đăng', exact: true })).toBeVisible();
  await expect(page.locator('.jobs-page .job-card-title')).toHaveCount(3);
});
