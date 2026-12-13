import { fillScheduleDateTime } from './schedule-date-time';
import { expect, test, type Page } from './recruiter-fixture';
import { z } from 'zod';

const first = '00000000-0000-4000-9000-000000000001';
const second = '00000000-0000-4000-9000-000000000002';
async function restoreFirst(page: Page) {
  const response = await page.request.get('/api/bff/auth/csrf');
  const token = z.object({ csrfToken: z.string() }).parse(await response.json()).csrfToken;
  const headers = { 'X-CSRF-Token': token };
  await page.request.patch(`/api/bff/recruiter/applications/${first}/status`, { headers, data: { status: 'reviewing', round: 'Sơ tuyển HR', notifyCandidate: false } });
  await page.request.put(`/api/bff/recruiter/applications/${first}/evaluation`, { headers, data: {} });
}
test('legacy detail opens booking before changing stage and retains manual evaluations', async ({ page }, info) => {
  await page.goto(`/recruiter/candidates/${first}`);
  await expect(page).toHaveURL(`/recruiter/candidates/${first}`);
  await expect(page.getByRole('heading', { name: 'Mai An', exact: true })).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.candidate-ai-explanation')).toContainText('chỉ mang tính tham khảo');
  await expect(page.getByRole('link', { name: 'Xem chi tiết tin', exact: true })).toBeVisible();
  const originalStatus = await page.locator('.candidate-personal-intro .candidate-status').innerText();
  const originalAiScore = await page.locator('.candidate-ai-score').textContent() ?? '';
  await page.screenshot({ path: info.outputPath('candidate-detail-desktop.png'), fullPage: true });
  try {
    await page.getByRole('button', { name: 'Cập nhật trạng thái', exact: true }).click();
    await page.getByRole('combobox', { name: 'Trạng thái', exact: true }).click();
    await page.getByRole('option', { name: 'Đang phỏng vấn', exact: true }).click();
    await page.getByRole('combobox', { name: 'Vòng tuyển dụng', exact: true }).click();
    await page.getByRole('option', { name: 'Phỏng vấn chuyên môn', exact: true }).click();
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    const booking = page.getByRole('dialog', { name: 'Đặt lịch phỏng vấn', exact: true });
    await expect(booking).toBeVisible();
    await expect(page.locator('.candidate-personal-intro .candidate-status')).toHaveText(originalStatus);
    await booking.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click();
    await expect(booking).toHaveCount(0);
    await page.locator('.candidate-form-close').click();
    await expect(page.locator('.candidate-action-form')).toHaveCount(0);
    await page.getByRole('button', { name: 'Đánh giá ứng viên', exact: true }).click();
    await page.getByRole('combobox', { name: 'Điểm đánh giá (1–5)', exact: true }).click();
    await page.getByRole('option', { name: '4/5', exact: true }).click();
    await page.getByRole('textbox', { name: 'Ghi chú', exact: true }).fill('Trao đổi thêm về kinh nghiệm dự án.');
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(page.locator('.candidate-manual-rating')).toContainText('4/5');
    await expect(page.locator('.candidate-ai-score')).toHaveText(originalAiScore);
    await page.reload();
    await expect(page.locator('.candidate-personal-intro .candidate-status')).toHaveText(originalStatus);
    await expect(page.locator('.candidate-manual-rating')).toContainText('4/5');
  } finally { await restoreFirst(page); }
});

test('schedule interview using Vietnam time and show the created schedule', async ({ page }) => {
  const token = (await (await page.request.get('/api/bff/auth/csrf')).json()).csrfToken;
  let applicant = await (await page.request.get(`/api/bff/recruiter/job-applications/${second}`)).json();
  // The booking endpoint requires an applicant who has passed screening.
  for (const status of ['reviewing', 'shortlisted']) {
    const response = await page.request.patch(`/api/bff/recruiter/job-applications/${second}/status`, { headers: { 'X-CSRF-Token': token }, data: { status, version: applicant.version } });
    expect(response.ok()).toBe(true); applicant = await response.json();
  }
  await page.goto(`/recruiter/candidates/${second}`);
  await page.getByRole('heading', { name: 'Bảo Minh', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Lên lịch phỏng vấn', exact: true }).click();
  const form = page.locator('.iw-form-dialog'); await expect(form).toBeVisible();
  await form.locator('#iw-round').fill('Phỏng vấn chuyên môn');
  await fillScheduleDateTime(form, 'start', '2030-11-01T10:00');
  await fillScheduleDateTime(form, 'end', '2030-11-01T11:00');
  await form.locator('#iw-meeting').fill('https://example.test/interview');
  await form.getByRole('button', { name: 'Gửi lời mời', exact: true }).click();
  const created = page.waitForResponse(response => response.url().endsWith('/api/bff/recruiter/interviews') && response.request().method() === 'POST');
  await form.getByRole('button', { name: 'Xác nhận gửi lời mời', exact: true }).click();
  expect((await created).status()).toBe(201);
  await expect(form).toHaveCount(0);
  await expect.poll(async () => (await (await page.request.get(`/api/bff/recruiter/job-applications/${second}`)).json()).status).toBe('interview_scheduled');
});

test('mobile layout, existing CV viewer and missing profile state', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto(`/recruiter/candidates/${first}`);
  await expect(page.getByRole('heading', { name: 'Mai An', exact: true })).toBeVisible({ timeout: 30000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: info.outputPath('candidate-detail-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Hồ sơ CV', exact: true }).click();
  await expect(page.locator('.candidate-cv-frame')).toBeVisible();
  await page.goto('/recruiter/candidates/00000000-0000-4000-9000-999999999999');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy hồ sơ ứng viên.', exact: true })).toBeVisible();
});
