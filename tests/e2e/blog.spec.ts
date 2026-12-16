import { expect, test } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

test.skip(process.env.BLOG_E2E_MOCK !== '1', 'Run with playwright.blog.config.ts');
let close: (() => Promise<void>) | undefined;
test.beforeAll(async () => { close = await startSubscriptionAuthServer({ role: 'ADMIN' }); });
test.afterAll(async () => { await close?.(); });

test('article only renders supported markup and safe links', async ({ page }) => {
  await page.route('**/api/bff/blog/posts/noi-dung', route => route.fulfill({ json: {
    slug: 'noi-dung', title: 'Nội dung', firstPublishedAt: '2026-12-16T00:00:00Z',
    contentHtml: '<h2 onclick="alert(1)">Mở đầu</h2><p><strong>Tóm tắt</strong></p>' +
      '<script>alert(2)</script><a href="javascript:alert(3)">Bỏ qua</a><a href="/jobs">Việc mới</a>',
  } }));
  await page.goto('/cam-nang-nghe-nghiep/noi-dung');
  const article = page.locator('main article');
  await expect(article.locator('strong')).toHaveText('Tóm tắt');
  await expect(article.locator('script, [onclick], [href^="javascript:"]')).toHaveCount(0);
  await expect(article.getByRole('link', { name: 'Việc mới' })).toHaveAttribute('href', '/jobs');
});

test('public navigation, category, contents, empty state and recovery', async ({ page }, info) => {
  await page.goto('/');
  await page.locator('#news').getByText('Đọc thêm').first().click();
  await expect(page.locator('main article')).toContainText('Một bản CV tốt');
  await page.getByText('Mục lục', { exact: true }).click();
  await page.getByRole('link', { name: 'Mô tả kinh nghiệm' }).click();
  await expect(page).toHaveURL(/#muc-1$/);
  await page.goto('/cam-nang-nghe-nghiep');
  await expect(page.locator('main article')).toHaveCount(2);
  await page.screenshot({ path: info.outputPath('guide.png') });
  await page.setViewportSize({ width: 375, height: 812 });
  const filters = page.getByRole('navigation', { name: 'Chuyên mục' });
  await filters.getByText('Định hướng nghề nghiệp').click();
  await expect(page.getByText('Chưa có bài viết trong chuyên mục này.')).toBeVisible();
  await filters.getByText('Bí kíp tìm việc').click();
  await expect(page.locator('main article')).toHaveCount(1);
  await page.locator('main article h2 a').click();
  await expect(page.locator('main h1')).toContainText('Một chiếc CV');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: info.outputPath('article.png') });
  await page.route('**/api/bff/blog/posts?*', route => route.fulfill({ status: 503, json: {} }), { times: 1 });
  await page.goto('/cam-nang-nghe-nghiep');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.locator('main article')).toHaveCount(2);
});

test('admin creates a category, writes, updates, publishes and hides a post', async ({ page }, info) => {
  const login = await page.request.post('/api/bff/auth/login', {
    data: { email: 'admin@example.test', password: 'TalentAI2026!', role: 'admin' },
  });
  expect(login.status()).toBe(200);
  await page.goto('/admin/blog');
  await expect(page.locator('main article')).toHaveCount(2);
  await page.screenshot({ path: info.outputPath('admin.png') });
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Chuyên mục', exact: true }).click();
  await dialog.getByLabel('Tên chuyên mục').fill('Học nghề');
  await dialog.getByRole('button', { name: 'Thêm' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Viết bài' }).click();
  await dialog.getByLabel('Tiêu đề bài viết').fill('Bài kiểm thử');
  await dialog.getByLabel('Đường dẫn').fill('bai-kiem-thu');
  await dialog.getByLabel('Chuyên mục').selectOption({ label: 'Học nghề' });
  await dialog.getByLabel('Nội dung Markdown').fill('## Mục đầu\n\nNội dung thử');
  await dialog.locator('input[type=file]').setInputFiles('public/images/states/mascot-empty.webp');
  await expect(dialog.getByText('Gỡ ảnh')).toBeVisible();
  await page.screenshot({ path: info.outputPath('editor.png') });
  await dialog.getByText('Lưu bản nháp').click();
  const row = page.locator('article').filter({ hasText: 'Bài kiểm thử' });
  await expect(row).toBeVisible();
  const endpoint = '/api/bff/blog/posts/bai-kiem-thu';
  expect((await page.request.get(endpoint)).status()).toBe(404);
  await row.getByText('Bài kiểm thử').click();
  await dialog.getByLabel('Tóm tắt').fill('Nội dung đã sửa');
  await page.route('**/api/bff/admin/blog/posts/*', route => route.fulfill({
    status: 409, json: { error: { code: 'VERSION_CONFLICT' } },
  }), { times: 1 });
  await dialog.getByText('Lưu thay đổi').click();
  await expect(dialog.getByRole('alert')).toContainText('Dữ liệu đã thay đổi');
  await expect(dialog.getByLabel('Tóm tắt')).toHaveValue('Nội dung đã sửa');
  await dialog.getByText('Lưu thay đổi').click();
  await expect(dialog).toHaveCount(0);
  await row.getByText('Xuất bản').click();
  await dialog.getByText('Xác nhận đăng').click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Đã đăng', exact: true }).click();
  await expect(row).toBeVisible();
  const article = await (await page.request.get(endpoint)).json();
  expect(article.excerpt).toBe('Nội dung đã sửa');
  expect(article.history).toBeUndefined();
  expect(article.category.name).toBe('Học nghề');
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await row.getByText('Ẩn bài').click();
  await dialog.getByText('Xác nhận ẩn').click();
  await expect(dialog).toHaveCount(0);
  expect((await page.request.get(endpoint)).status()).toBe(404);
});
