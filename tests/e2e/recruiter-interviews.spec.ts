import { fillScheduleDateTime } from './schedule-date-time';
import { test, expect, selectScheduleFilter } from './interview-fixture';

test('calendar views lay out overlapping appointments and preserve filters in the URL', async ({ page }, info) => {
    await page.goto('/recruiter/interviews?date=2026-12-12&view=agenda');
    await expect(page.getByRole('heading', { name: 'Lịch phỏng vấn', exact: true })).toBeVisible();
    await expect(page.locator('.iw-appointment')).toHaveCount(8);
    await selectScheduleFilter(page, 'Trạng thái', 'Chờ phản hồi');
    await expect(page).toHaveURL(/filter=pending/); await expect(page.locator('.iw-appointment')).toHaveCount(2);
    await page.getByRole('button', { name: 'Đặt lại', exact: true }).click();
    await page.goto('/recruiter/interviews?date=2026-12-14&view=week');
    await expect(page.locator('.iw-time-event')).toHaveCount(4);
    const positions = await page.locator('.iw-time-event').evaluateAll(elements => elements.slice(0, 2).map(element => (element as HTMLElement).style.left));
    expect(positions[0]).not.toEqual(positions[1]);
    await page.screenshot({ path: info.outputPath('interview-week-desktop.png'), fullPage: true });
    await page.getByRole('button', { name: 'Tháng', exact: true }).click(); await expect(page.locator('.iw-month-cell')).toHaveCount(42);
    await page.getByRole('button', { name: 'Ngày', exact: true }).click(); await expect(page.locator('.iw-day-view')).toBeVisible();
    await page.getByRole('button', { name: 'Danh sách', exact: true }).click();
    await page.getByRole('textbox', { name: 'Tìm lịch trong khoảng đang xem' }).fill('khong-co-ung-vien'); await expect(page).toHaveURL(/view=agenda/); await expect(page.locator('.iw-empty')).toBeVisible();
    await page.reload(); await expect(page.getByRole('textbox', { name: 'Tìm lịch trong khoảng đang xem' })).toHaveValue('khong-co-ung-vien');
});

test('creates a draft then edits, invites, cancels and audits using reviewed versions', async ({ page }) => {
    await page.goto('/recruiter/interviews?date=2027-01-15'); await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
    const form = page.locator('.iw-form-dialog'); await form.getByRole('button', { name: 'Lưu nháp', exact: true }).click(); await expect(form.getByText('Chọn vị trí tuyển dụng.', { exact: true })).toBeVisible();
    await form.locator('#iw-job').click(); await form.locator('.iw-picker-row').filter({ hasText: 'Web Developer (React.js)' }).click();
    await form.locator('#iw-applicant').click(); await form.locator('.iw-picker-row').first().click();
    await form.locator('#iw-round').fill('Vòng kiểm thử giao diện'); await fillScheduleDateTime(form, 'start', '2027-01-15T09:00'); await fillScheduleDateTime(form, 'end', '2027-01-15T10:00'); await form.locator('#iw-meeting').fill('https://meet.google.com/interview-ui');
    const created = page.waitForResponse(response => response.url().endsWith('/api/bff/recruiter/interviews') && response.request().method() === 'POST');
    await form.getByRole('button', { name: 'Lưu nháp', exact: true }).click(); const response = await created; expect(response.status()).toBe(201);
    const item = await response.json(); expect(item.invitationStatus).toBe('draft'); expect(item.startTime).toBe('2027-01-15T02:00:00.000Z'); await expect(form).toHaveCount(0);
    await page.goto(`/recruiter/interviews?date=2027-01-15&interview=${item.id}`); const detail = page.locator('.iw-detail-page');
    await detail.getByRole('button', { name: 'Đổi lịch', exact: true }).click(); const edit = page.locator('.iw-form-dialog'); await edit.locator('#iw-round').fill('Vòng đã chỉnh sửa'); await edit.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click(); await expect(edit).toHaveCount(0); await expect(detail).toContainText('Vòng đã chỉnh sửa');
    await detail.getByRole('button', { name: 'Gửi lời mời', exact: true }).click(); const sent = page.waitForResponse(response => response.url().endsWith('/send-invitation')); await page.getByRole('button', { name: 'Xác nhận gửi lời mời', exact: true }).click(); expect((await sent).status()).toBe(200); await expect(detail).toContainText('Chờ phản hồi');
    await detail.getByRole('button', { name: 'Hủy lịch', exact: true }).click(); await page.getByLabel('Lý do hủy').fill('Kết thúc kịch bản kiểm thử.'); await page.getByRole('button', { name: 'Xác nhận hủy lịch', exact: true }).click(); await expect(detail.locator('.iw-detail-header')).toContainText('Đã hủy');
    await detail.getByRole('tab', { name: 'Lịch sử', exact: true }).click(); await expect(detail.locator('.iw-history')).toContainText('Hủy lịch phỏng vấn');
});

test('shows an independent error and recovers without fabricated appointments', async ({ page }) => {
    await page.route('**/api/bff/recruiter/interviews?*', route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'private database error' } } }));
    await page.goto('/recruiter/interviews?date=2026-12-12&view=agenda'); const main = page.getByRole('region', { name: 'Lịch phỏng vấn của doanh nghiệp' }); await expect(main.getByRole('alert')).toContainText('Dịch vụ phỏng vấn tạm gián đoạn'); await expect(main).not.toContainText('private database error');
    await page.unroute('**/api/bff/recruiter/interviews?*'); await main.getByRole('button', { name: 'Thử lại' }).click(); await expect(main.locator('.iw-appointment')).toHaveCount(8);
});
