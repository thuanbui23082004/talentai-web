import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';
import { test, expect } from './interview-fixture';

const directory = resolve('artifacts/interview-workspace');

test('calendar fills the viewport, keeps navigation in place and scrolls records internally', async ({ page }) => {
    const items = Array.from({ length: 18 }, (_, index) => ({
        ...mockRecruiterInterviews[index % mockRecruiterInterviews.length],
        id: `95000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    }));
    await page.route('**/api/bff/recruiter/interviews?*', route => route.fulfill({ json: { items, meta: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } } }));
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1600, height: 900 }, { width: 375, height: 812 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/recruiter/interviews?date=2026-12-10&view=agenda');
        await expect(page.locator('.iw-rich-appointment')).toHaveCount(18);
        const agenda = page.locator('.iw-agenda');
        const toolbar = page.locator('.iw-topbar');
        const before = await toolbar.boundingBox();
        await agenda.evaluate(element => { element.scrollTop = element.scrollHeight; });
        await expect(page.locator('.iw-rich-appointment').last()).toBeInViewport();
        expect((await toolbar.boundingBox())!.y).toBe(before!.y);
        expect(await agenda.evaluate(element => element.scrollHeight > element.clientHeight && element.scrollTop > 0)).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
        if (viewport.width > 900) {
            const sidebar = await page.locator('.iw-sidebar').boundingBox();
            expect(sidebar!.width).toBeGreaterThanOrEqual(288);
            expect(sidebar!.width).toBeLessThanOrEqual(328);
            const main = await page.locator('.recruiter-main').boundingBox();
            const heading = await page.locator('.iw-page-heading').boundingBox();
            expect(heading!.y - main!.y).toBeLessThanOrEqual(20);
            expect(heading!.x - main!.x).toBeLessThanOrEqual(24);
        }
    }
    await page.unroute('**/api/bff/recruiter/interviews?*');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/recruiter/interviews?date=2026-12-12&view=agenda');
    await page.locator('.iw-rich-appointment-open').first().click();
    await expect(page.locator('.iw-detail-page')).toBeVisible();
    expect(await page.locator('body').evaluate(element => getComputedStyle(element).overflow)).not.toBe('hidden');
});

test('wide month picker and richer appointment cards expose distinct calendar states', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    await page.clock.setFixedTime(new Date('2026-12-13T03:00:00Z'));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recruiter/interviews?date=2026-12-14&view=agenda');
    const calendar = page.locator('.iw-mini-calendar-wide');
    await expect(page.locator('.iw-rich-appointment')).toHaveCount(8);
    await expect(calendar.getByRole('button', { name: 'Chọn ngày 14/12/2026', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(calendar.getByRole('button', { name: 'Chọn ngày 13/12/2026', exact: true })).toHaveAttribute('aria-current', 'date');
    await expect(calendar.locator('.iw-mini-footer')).toContainText('14/12: 2 buổi');
    await expect(calendar.locator('.iw-mini-grid button[aria-pressed=true] i')).toHaveCount(1);
    await expect(page.locator('.iw-rich-appointment').first()).toContainText('60 phút');
    await expect(page.locator('.iw-rich-appointment').first()).toContainText('Google Meet');
    await expect(page.locator('.iw-rich-person .iw-avatar').first()).toBeVisible();
    await expect(page.locator('.recruiter-user')).not.toContainText(/Đang tải|Đang kiểm tra/);
    await page.screenshot({ path: resolve(directory, 'desktop-list.png'), animations: 'disabled' });
    await page.locator('.iw-sidebar').screenshot({ path: resolve(directory, 'mini-calendar-filters.png'), animations: 'disabled' });
    await calendar.getByRole('button', { name: 'Tháng 12, 2026', exact: true }).click();
    const picker = page.getByRole('dialog', { name: 'Chọn tháng và năm', exact: true });
    await picker.getByRole('combobox', { name: 'Tháng', exact: true }).selectOption('2');
    await picker.getByRole('combobox', { name: 'Năm', exact: true }).selectOption('2028');
    await picker.getByRole('button', { name: 'Xong', exact: true }).click();
    await expect(calendar.getByRole('heading', { name: 'Tháng 2, 2028', exact: true })).toBeVisible();
    await expect(calendar.getByRole('button', { name: 'Chọn ngày 29/02/2028', exact: true })).toBeVisible();
    await page.goto('/recruiter/interviews?date=2026-12-12&view=day');
    await expect(page.locator('.iw-time-event')).toHaveCount(2);
    await expect(page.locator('.iw-time-event').first()).toContainText('60 phút');
    await expect(page.locator('#iw-filter-job')).toBeEnabled();
    await expect(page.locator('.recruiter-user')).not.toContainText(/Đang tải|Đang kiểm tra/);
    await page.screenshot({ path: resolve(directory, 'desktop-day.png'), animations: 'disabled' });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/recruiter/interviews?date=2026-12-12&view=agenda');
    await expect(page.locator('.iw-rich-appointment').first()).toBeVisible();
    await page.screenshot({ path: resolve(directory, 'mobile-list.png'), animations: 'disabled' });
    await page.getByRole('button', { name: 'Chọn ngày', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Chọn ngày phỏng vấn', exact: true })).toBeVisible();
    await expect(page.locator('.iw-mini-month-switch')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
