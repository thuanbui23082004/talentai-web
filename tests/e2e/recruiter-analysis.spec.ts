import { expect, test } from './recruiter-fixture';

for (const width of [1280, 375]) {
  test(`job detail at ${width}px keeps applicant navigation without inline screening`, async ({ page }) => {
    const jobId = '00000000-0000-4000-8000-000000000203';
    await page.setViewportSize({ width, height: 850 });
    await page.goto(`/recruiter/jobs/${jobId}`);
    await expect(page.locator('#job-overview .detail-highlights')).toBeVisible();
    await expect(page.locator('.detail-screening, .ai-screening-section')).toHaveCount(0);
    await expect(page.getByText('Sàng lọc & xếp hạng ứng viên', { exact: true })).toHaveCount(0);
    const applicants = page.locator('.detail-applicants-button');
    await expect(applicants).toHaveAttribute('href', `/recruiter/candidates?jobId=${jobId}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const jobs = page.waitForResponse(response => new URL(response.url()).pathname === '/api/bff/recruiter/jobs');
    await applicants.click();
    expect((await jobs).ok()).toBe(true);
    await expect(page).toHaveURL(`/recruiter/candidates?jobId=${jobId}`);
    await expect(page.getByRole('button', { name: 'Bảng xếp hạng AI', exact: true })).toBeVisible();
  });
}

test('matching reports failure, retries and displays matched and missing skills', async ({ page }, info) => {
  const id = '00000000-0000-4000-9000-000000000002';
  await page.goto(`/recruiter/candidates/${id}`);
  const panel = page.locator('.ai-matching-panel').first();
  await expect(panel.getByRole('button', { name: 'Đối sánh lại', exact: true })).toBeVisible();
  await page.route(`**/api/bff/recruiter/applications/${id}/matching`, async route => {
    await route.continue({ headers: { ...route.request().headers(), 'x-mock-scenario': 'analysis-failed' } });
  });
  await panel.getByRole('button', { name: 'Đối sánh lại', exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText('Phân tích chưa thành công');
  await page.unroute(`**/api/bff/recruiter/applications/${id}/matching`);
  await panel.getByRole('button', { name: 'Đối sánh lại', exact: true }).click();
  await expect(page.locator('.ui-toast:not([data-ending])').first()).toContainText(/Đã xử lý|Đã cập nhật kết quả đối sánh/);
  await expect(panel.getByRole('heading', { name: 'Kỹ năng phù hợp' })).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Kỹ năng còn thiếu' })).toBeVisible();
  await expect(panel.locator('.ai-skill-columns section').first()).toContainText('SQL');
  await expect(panel.locator('.ai-skill-columns section').last()).toContainText('React');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('matching-desktop.png'), fullPage: true });
});
