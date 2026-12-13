import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, expect, selectScheduleFilter } from './interview-fixture';
import { showInterviewDesignExamples } from './interview-design-fixture';

const exportDirectory = resolve('artifacts/interview-calendar');

test('empty day keeps the grid and navigates to the next scheduled day', async ({ page }) => {
    await mkdir(exportDirectory, { recursive: true });
    await page.clock.setFixedTime(new Date('2026-12-13T00:00:00Z'));
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto('/recruiter/interviews?date=2026-12-13&view=day');
    const calendar = page.getByRole('region', { name: 'Lịch phỏng vấn của doanh nghiệp' });
    await expect(calendar.getByText('Chưa có lịch phỏng vấn ngày 13/12', { exact: true })).toBeVisible();
    await expect(page.locator('.iw-hour-slot')).toHaveCount(10);
    const first = await page.locator('.iw-hour-slot').first().boundingBox(); expect(first!.height).toBe(160);
    await expect(calendar.locator('.iw-empty')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Đặt lịch', exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Đến lịch tiếp theo', exact: true })).toBeVisible();
    await expect(page.locator('#iw-filter-job')).toBeEnabled();
    await expect(page.locator('.recruiter-user')).not.toContainText(/Đang tải|Đang kiểm tra/);
    await page.screenshot({ path: resolve(exportDirectory, 'desktop-empty.png'), fullPage: true, animations: 'disabled' });
    await selectScheduleFilter(page, 'Trạng thái', 'Đã từ chối');
    await expect(calendar.getByText('Không có lịch phù hợp', { exact: true })).toBeVisible();
    await calendar.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
    await page.getByRole('button', { name: 'Đến lịch tiếp theo', exact: true }).click();
    await expect(page).toHaveURL(/date=2026-12-14/);
    await expect(page.locator('.iw-time-event')).toHaveCount(2);
});

test('exports desktop agenda, calendar states and compact filter menu', async ({ page }) => {
    await mkdir(exportDirectory, { recursive: true });
    await page.clock.setFixedTime(new Date('2026-12-13T00:00:00Z'));
    await showInterviewDesignExamples(page);
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto('/recruiter/interviews?date=2026-12-13');
    const rows = page.locator('.iw-appointment'); await expect(rows).toHaveCount(3);
    await expect(page.locator('.iw-agenda-group')).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Danh sách', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(rows.first()).toContainText('Nguyễn Minh Anh'); await expect(rows.nth(1)).toContainText('Trực tiếp');
    await expect(rows.first()).toContainText('09:00'); await expect(rows.first()).toContainText('10:00');
    await expect(page.locator('#iw-filter-job')).toBeEnabled();
    await expect(page.locator('.recruiter-user')).not.toContainText(/Đang tải|Đang kiểm tra/);
    await page.screenshot({ path: resolve(exportDirectory, 'desktop-agenda.png'), fullPage: true, animations: 'disabled' });
    await page.screenshot({ path: resolve(exportDirectory, 'desktop-populated.png'), fullPage: true, animations: 'disabled' });
    const mini = page.locator('.iw-mini-calendar');
    await expect(mini.getByRole('heading', { name: 'Tháng 12, 2026', exact: true })).toBeVisible();
    await mini.getByRole('button', { name: 'Chọn ngày 14/12/2026', exact: true }).click();
    await expect(mini.locator('[aria-current=date]')).toHaveText('13');
    await expect(mini.locator('.iw-mini-grid button[aria-pressed=true]')).toHaveText('14');
    await expect(mini.locator('.iw-mini-grid button[aria-pressed=true] i')).toHaveCount(1);
    expect((await page.locator('.iw-sidebar').boundingBox())!.width).toBe(328);
    await page.locator('.iw-sidebar').screenshot({ path: resolve(exportDirectory, 'sidebar-calendar.png'), animations: 'disabled' });
    await mini.getByRole('button', { name: 'Chọn ngày 13/12/2026', exact: true }).click();
    await selectScheduleFilter(page, 'Trạng thái', 'Chờ phản hồi');
    const trigger = page.getByRole('combobox', { name: 'Trạng thái', exact: true }); await trigger.click();
    const option = page.getByRole('option', { name: 'Chờ phản hồi', exact: true });
    await expect(option).toHaveAttribute('aria-selected', 'true');
    const control = await trigger.boundingBox();
    await expect.poll(async () => (await page.locator('.iw-filter-menu').boundingBox())!.width).toBeCloseTo(control!.width, 0);
    await page.screenshot({ path: resolve(exportDirectory, 'desktop-filter-menu.png'), animations: 'disabled' });
    await page.keyboard.press('Escape');
    await page.locator('.iw-sidebar').getByRole('button', { name: 'Đặt lại', exact: true }).click();
    await expect(rows).toHaveCount(3);
    await rows.nth(1).getByRole('link').click();
    const detail = page.locator('.iw-detail-page');
    await expect(detail).toContainText('Phòng họp 3, văn phòng TalentAI');
    await expect(detail).toContainText('Người phỏng vấn');
    await page.screenshot({ path: resolve(exportDirectory, 'desktop-detail.png'), fullPage: true, animations: 'disabled' });
});

test('exports mobile agenda with date picker and bottom-sheet filters', async ({ page }) => {
    await mkdir(exportDirectory, { recursive: true });
    await page.clock.setFixedTime(new Date('2026-12-13T00:00:00Z'));
    await showInterviewDesignExamples(page);
    await page.setViewportSize({ width: 390, height: 960 });
    await page.goto('/recruiter/interviews?date=2026-12-13');
    await expect(page.locator('.iw-agenda')).toBeVisible(); await expect(page.locator('.iw-appointment')).toHaveCount(3);
    await expect(page.locator('.iw-agenda-group')).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: resolve(exportDirectory, 'mobile-agenda.png'), fullPage: true, animations: 'disabled' });
    await page.getByRole('button', { name: 'Chọn ngày', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Chọn ngày phỏng vấn', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
    const filters = page.getByRole('dialog', { name: 'Bộ lọc lịch', exact: true }); await expect(filters).toBeVisible();
    await page.screenshot({ path: resolve(exportDirectory, 'mobile-filters.png'), animations: 'disabled' });
    await selectScheduleFilter(page, 'Trạng thái', 'Đã từ chối');
    await page.getByRole('button', { name: 'Xem lịch', exact: true }).click();
    await expect(page.getByText('Không có lịch phù hợp', { exact: true })).toBeVisible();
});

test('booking action bar stays visible while scrolling and hides interviewer input', async ({ page }) => {
    for (const width of [375, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/recruiter/interviews?date=2027-01-15');
        await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
        const form = page.locator('.iw-form-dialog'); await expect(form).toBeVisible();
        await expect(form).not.toContainText('Người phỏng vấn');
        await expect(form.locator('input[type="datetime-local"]')).toHaveCount(0);
        const bounds = await form.boundingBox();
        expect(bounds!.x + bounds!.width / 2).toBeCloseTo(width / 2, 0);
        expect(bounds!.y + bounds!.height / 2).toBeCloseTo(450, 0);
        expect(await form.locator('.iw-form-header').evaluate(element => getComputedStyle(element).backgroundImage)).toContain('linear-gradient');
        const start = await form.locator('.iw-datetime-field').first().boundingBox();
        const end = await form.locator('.iw-datetime-field').last().boundingBox();
        if (width > 700) expect(start!.y).toBeCloseTo(end!.y, 0);
        else expect(end!.y).toBeGreaterThan(start!.y + start!.height);
        await form.locator('#iw-start-date').click();
        const calendar = page.getByRole('dialog', { name: 'Chọn ngày', exact: true });
        await expect(calendar.getByRole('button', { name: 'Chọn tháng và năm', exact: true })).toBeVisible();
        await page.screenshot({ path: resolve(exportDirectory, `booking-calendar-${width}.png`), animations: 'disabled' });
        await page.keyboard.press('Escape');
        await expect(calendar).toBeHidden();
        await expect(form).toBeVisible();
        await expect(form.locator('#iw-start-date')).toBeFocused();
        const footer = form.locator('>.iw-form-footer');
        const before = await footer.boundingBox();
        expect(before!.y).toBeGreaterThanOrEqual(0); expect(before!.y + before!.height).toBeLessThanOrEqual(900);
        await form.locator('.iw-dialog-body').evaluate(element => { element.scrollTop = element.scrollHeight; });
        const after = await footer.boundingBox(); expect(after!.y).toBeCloseTo(before!.y, 0);
        await expect(footer.getByRole('button', { name: 'Gửi lời mời', exact: true })).toBeInViewport();
        await form.locator('.iw-dialog-body').evaluate(element => { element.scrollTop = 0; });
        await form.screenshot({ path: resolve(exportDirectory, `booking-form-${width}.png`), animations: 'disabled' });
        await page.keyboard.press('Escape');
    }
});

test('editing preserves existing interviewer data without showing participant fields', async ({ page }) => {
    const id = '91000000-0000-4000-8000-000000000002';
    const before = await (await page.request.get(`/api/bff/recruiter/interviews/${id}`)).json();
    let submitted: { interviewers?: string[] } | undefined;
    await page.route(`**/api/bff/recruiter/interviews/${id}`, async route => {
        if (route.request().method() !== 'PATCH') return route.fallback();
        submitted = route.request().postDataJSON();
        await route.fulfill({ json: { ...before, ...submitted, version: before.version + 1 } });
    });
    await page.goto(`/recruiter/interviews?date=2026-12-12&interview=${id}`);
    await page.getByRole('button', { name: 'Đổi lịch', exact: true }).click();
    const form = page.locator('.iw-form-dialog'); await form.locator('#iw-round').fill('Vòng đã tinh chỉnh giao diện');
    await form.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(form).toBeHidden(); expect(submitted?.interviewers).toEqual(before.interviewers);
});
