import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';
import type { components } from '../../src/lib/api/generated/schema';
import { test, expect } from './interview-fixture';

test('week and month cards preview loaded information, copy a link and preserve navigation and layout', async ({ page }) => {
    const plans = [
        [3, '10:00', '11:00', 'Phạm Minh Khôi', 'Backend Engineer (Node.js)', 'completed'],
        [8, '14:30', '15:30', 'Đặng Ngọc Anh', 'UI/UX Product Designer', 'completed'],
        [11, '22:43', '22:45', 'Thuận Bùi', 'Frontend Developer (Junior)', 'completed'],
        [14, '09:30', '10:30', 'Lê Thảo Vy', 'Senior Product Designer', 'accepted'],
        [14, '14:00', '15:00', 'Trần Quốc Bảo', 'Fullstack React/Go', 'pending'],
        [14, '16:00', '17:00', 'Nguyễn Hải An', 'Chuyên viên thiết kế trải nghiệm sản phẩm', 'pending'],
        [15, '10:00', '11:00', 'Nguyễn Hoàng Nam', 'Mobile Flutter Developer', 'accepted'],
        [15, '15:00', '15:45', 'Bùi Thanh Trúc', 'HR Business Partner', 'pending'],
        [17, '09:00', '10:00', 'Đỗ Gia Huy', 'DevOps / Cloud Engineer', 'accepted'],
        [17, '13:30', '14:30', 'Lý Mỹ Duyên', 'Product Manager', 'accepted'],
        [17, '15:00', '16:00', 'Phạm Hoàng Anh', 'Senior Backend Engineer', 'pending'],
        [22, '10:30', '11:30', 'Trịnh Xuân Mai', 'Data Analyst', 'accepted'],
    ] as const;
    const items: components['schemas']['RecruiterInterview'][] = plans.map(([day, start, end, fullName, jobTitle, status], index) => {
        const stamp = (time: string) => new Date(`2026-12-${String(day).padStart(2, '0')}T${time}:00+07:00`).toISOString();
        return { ...mockRecruiterInterviews[2], id: `98000000-0000-4000-8000-${String(index).padStart(12, '0')}`, candidate: { ...mockRecruiterInterviews[2].candidate!, fullName }, jobTitle, startTime: stamp(start), endTime: stamp(end), status: status === 'completed' ? 'completed' : 'scheduled', invitationStatus: status === 'completed' ? 'accepted' : status, meetingUrl: 'https://meet.google.com/talentai-calendar' };
    });
    await page.clock.setFixedTime(new Date('2026-12-13T03:00:00Z'));
    await page.route('**/api/bff/recruiter/interviews?*', route => route.fulfill({ json: { items, meta: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } } }));
    let detailReads = 0;
    page.on('request', request => { if (/^\/api\/bff\/recruiter\/interviews\/[\da-f-]{36}$/.test(new URL(request.url()).pathname)) detailReads++; });
    const directory = resolve('artifacts/interview-workspace'); await mkdir(directory, { recursive: true });
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.goto('/recruiter/interviews?date=2026-12-13&view=month');
    await expect(page.locator('.iw-month-today-label')).toHaveText('Hôm nay');
    await expect(page.getByRole('button', { name: '+1 lịch khác', exact: true })).toHaveCount(2);
    await page.screenshot({ path: resolve(directory, 'modern-month.png'), animations: 'disabled' });
    const event = page.locator('.iw-month-event').filter({ hasText: 'Thuận Bùi' });
    await event.hover();
    const preview = page.getByRole('dialog');
    await expect(preview).toContainText('22:43–22:45'); await expect(preview).toContainText('Frontend Developer (Junior)');
    await expect(preview).not.toContainText('Người phỏng vấn');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await preview.getByRole('button', { name: 'Sao chép liên kết', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://meet.google.com/talentai-calendar');
    await expect(preview.getByRole('link', { name: 'Xem chi tiết', exact: true })).toHaveAttribute('href', new RegExp(items[2].id));
    await page.screenshot({ path: resolve(directory, 'modern-month-preview.png'), animations: 'disabled' });
    await page.keyboard.press('Escape'); await expect(preview).toHaveCount(0); expect(detailReads).toBe(0);
    await page.goto('/recruiter/interviews?date=2026-12-14&view=week');
    const weekly = page.locator('.iw-week-event').filter({ hasText: 'Lê Thảo Vy' });
    await weekly.getByRole('link').focus(); await expect(preview).toContainText('Senior Product Designer');
    await page.keyboard.press('Escape'); await expect(preview).toHaveCount(0);
    await page.screenshot({ path: resolve(directory, 'modern-week.png'), animations: 'disabled' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
