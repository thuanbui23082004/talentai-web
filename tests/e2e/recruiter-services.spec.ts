import { expect, test } from './recruiter-fixture';

test('service navigation, plan comparison and benefit details work', async ({ page }, info) => {
  await page.goto('/recruiter/dashboard');
  await page.locator('.recruiter-sidebar').getByRole('link', { name: 'Dịch vụ', exact: true }).click();
  await expect(page).toHaveURL('/recruiter/services');
  await expect(page.getByRole('heading', { name: 'Tuyển đúng người, phát triển đội ngũ' })).toBeVisible();
  await expect(page.locator('.service-tool-card')).toHaveCount(6);
  await expect(page.getByRole('link', { name: 'Mở bảng theo dõi', exact: true })).toHaveAttribute('href', '/recruiter/candidates/pipeline');
  await page.screenshot({ path: info.outputPath('recruiter-services-desktop.png'), fullPage: true });
  await page.locator('.recruiter-header-nav').getByRole('link', { name: 'Bảng giá', exact: true }).click();
  await expect(page).toHaveURL('/recruiter/pricing');
  await expect(page.locator('.service-plan-card')).toHaveCount(3);
  await expect(page.locator('.service-plan-card').nth(1)).toContainText('990.000');
  await page.getByRole('button', { name: 'Theo năm', exact: true }).click();
  await expect(page.locator('.service-plan-card').nth(1).locator('.service-plan-price strong')).toContainText('10.098.000');
  await page.locator('.service-plan-card').nth(1).getByRole('button', { name: 'Xem quyền lợi', exact: true }).click();
  await expect(page.locator('#plan-benefits')).toContainText('Quyền lợi gói Tăng trưởng');
  await expect(page.locator('#plan-benefits')).toContainText('1.782.000');
  await page.getByRole('button', { name: 'Đóng chi tiết', exact: true }).click();
  await expect(page.locator('#plan-benefits')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('recruiter-pricing-desktop.png'), fullPage: true });
  await page.locator('.recruiter-footer').getByRole('link', { name: 'Báo giá dịch vụ', exact: true }).click();
  await expect(page).toHaveURL('/recruiter/pricing');
});

test('service pages and their navigation fit a 360px screen', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of ['services', 'pricing']) {
    await page.goto(`/recruiter/${route}`);
    await expect(page.locator('.service-portal h1:visible')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`recruiter-${route}-mobile.png`), fullPage: true });
  }
  await page.locator('.service-page-nav').getByRole('link', { name: 'Bảng giá', exact: true }).click();
  await expect(page).toHaveURL('/recruiter/pricing');
  await expect(page.locator('.recruiter-sidebar .active')).toContainText('Dịch vụ');
  for (const width of [768, 900, 1100]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
