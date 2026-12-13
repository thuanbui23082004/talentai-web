import { fillScheduleDateTime, expectScheduleDateTime } from './schedule-date-time';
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

test.describe('booking from past calendar times', () => {
    test.use({ timezoneId: 'America/Los_Angeles' });
    const notice = 'Vui lòng chọn thời gian trong tương lai để đặt lịch phỏng vấn.';

    test('past day and week slots remain visible, explain blocked booking and preserve historical details', async ({ page }) => {
        let writes = 0;
        page.on('request', request => { if (request.method() === 'POST' && request.url().endsWith('/api/bff/recruiter/interviews')) writes++; });
        for (const view of ['day', 'week']) {
            await page.goto(`/recruiter/interviews?date=2026-12-10&view=${view}`);
            const slots = page.locator('.iw-hour-slot');
            await expect(slots).toHaveCount(view === 'day' ? 10 : 70);
            const past = page.getByRole('button', { name: 'Đặt lịch 8:00 ngày 10/12/2026', exact: true });
            await expect(past).toBeVisible();
            await past.click();
            await expect(page.locator('.ui-toast').filter({ hasText: notice })).toBeVisible();
            await expect(page.locator('.iw-form-dialog')).toHaveCount(0);
            await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
            await expect(page.locator('.iw-form-dialog')).toHaveCount(0);
            const historical = page.locator('[data-interview-id="91000000-0000-4000-8000-000000000006"]');
            await expect(historical).toContainText('09:00');
            await historical.locator('a').first().click();
            await expect(page).toHaveURL(/interviews\/91000000-0000-4000-8000-000000000006/);
            await expect(page.locator('.iw-detail-name')).toContainText('Đã hoàn thành');
        }
        await page.goto('/recruiter/interviews?date=2026-12-10&view=month');
        await page.getByRole('button', { name: 'Xem lịch ngày 10/12/2026', exact: true }).click();
        await expect(page).toHaveURL(/view=day/);
        await expect(page.locator('.iw-hour-slot')).toHaveCount(10);
        await page.goto('/recruiter/interviews?date=2026-11-01&view=agenda');
        await page.locator('.iw-empty').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
        await expect(page.locator('.ui-toast').filter({ hasText: notice })).toBeVisible();
        await expect(page.locator('.iw-form-dialog')).toHaveCount(0);
        expect(writes).toBe(0);
    });

    test('today blocks elapsed and exact-current slots while future booking and fresh clock checks work', async ({ page }) => {
        await page.goto('/recruiter/interviews?date=2026-12-12&view=day');
        for (const hour of [8, 10]) {
            await page.getByRole('button', { name: `Đặt lịch ${hour}:00 ngày 12/12/2026`, exact: true }).click({ position: { x: 8, y: 8 } });
            await expect(page.locator('.ui-toast').filter({ hasText: notice })).toBeVisible();
            await expect(page.locator('.iw-form-dialog')).toHaveCount(0);
        }
        await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
        const form = page.locator('.iw-form-dialog');
        await expectScheduleDateTime(form, 'start', '2026-12-12T11:00');
        await form.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click();
        const future = page.getByRole('button', { name: 'Đặt lịch 12:00 ngày 12/12/2026', exact: true });
        await future.click({ position: { x: 8, y: 8 } });
        await expectScheduleDateTime(form, 'start', '2026-12-12T12:00');
        await expectScheduleDateTime(form, 'end', '2026-12-12T13:00');
        await form.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click();
        // No clock interval/render is needed for an already-open page to reject it.
        await page.clock.setFixedTime(new Date('2026-12-12T05:00:00Z'));
        await future.click({ position: { x: 8, y: 8 } });
        await expect(page.locator('.ui-toast').filter({ hasText: notice })).toBeVisible();
        await expect(form).toHaveCount(0);
    });

    test('late-night general booking suggests the next day in Vietnam timezone', async ({ page }) => {
        await page.clock.setFixedTime(new Date('2026-12-12T16:30:00Z'));
        await page.goto('/recruiter/interviews?date=2026-12-12&view=day');
        await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
        await expectScheduleDateTime(page.locator('.iw-form-dialog'), 'start', '2026-12-13T00:00');
        await expectScheduleDateTime(page.locator('.iw-form-dialog'), 'end', '2026-12-13T01:00');
    });
});
