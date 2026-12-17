import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import type { components } from '../../src/lib/api/generated/schema';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';
import { test, expect } from './interview-fixture';

const directory = resolve('artifacts/interview-calendar');
const sample: components['schemas']['RecruiterInterview'] = {
    ...mockRecruiterInterviews[5], candidate: { ...mockRecruiterInterviews[5].candidate!, fullName: 'Nguyễn Minh Anh' },
    jobTitle: 'Chuyên viên Thiết kế sản phẩm', round: 'Vòng 2 · Trao đổi chuyên môn',
    startTime: '2026-12-11T15:43:00Z', endTime: '2026-12-11T15:45:00Z',
    meetingUrl: 'https://meet.google.com/talentai-interview', interviewers: ['Lê Hoàng Lan', 'Nguyễn Đức Anh'],
    message: 'Chào Minh Anh,\n\nBuổi trao đổi tập trung vào các dự án thiết kế sản phẩm của bạn.\nVui lòng chuẩn bị portfolio và tham gia trước giờ hẹn 5 phút.',
    result: 'passed', resultNote: 'Tư duy sản phẩm rõ ràng, trình bày tốt các quyết định thiết kế.\nCó thể trao đổi sâu hơn về đo lường hiệu quả ở vòng tiếp theo.',
};
async function present(page: Page, items = [sample]) {
    const application = await (await page.request.get(`/api/bff/recruiter/job-applications/${sample.applicationId}`)).json();
    await page.route(`**/api/bff/recruiter/job-applications/${sample.applicationId}`, route => route.fulfill({ json: { ...application, fullName: sample.candidate!.fullName, email: 'minhanh@example.test', phone: '090 123 4567', avatarUrl: undefined } }));
    await page.route('**/api/bff/recruiter/interviews?*', route => {
        const params = new URL(route.request().url()).searchParams;
        const visible = items.filter(item => (!params.get('from') || item.startTime.slice(0, 10) >= params.get('from')!) && (!params.get('to') || item.startTime.slice(0, 10) <= params.get('to')!));
        return route.fulfill({ json: { items: visible, meta: { page: 1, pageSize: 100, totalItems: visible.length, totalPages: 1 } } });
    });
    await page.route('**/api/bff/recruiter/interviews/*', route => {
        const item = items.find(item => new URL(route.request().url()).pathname.endsWith('/' + item.id));
        return item && route.request().method() === 'GET' ? route.fulfill({ json: item }) : route.fallback();
    });
    const actorId = '00000000-0000-4000-8000-000000000101';
    const before = { ...sample, startTime: '2026-12-17T07:00:00Z', endTime: '2026-12-17T08:00:00Z' };
    await page.route(`**/api/bff/recruiter/interviews/${sample.id}/history`, route => route.fulfill({ json: { items: [
        { id: '99000000-0000-4000-8000-000000000001', interviewId: sample.id, actorId, action: 'created', createdAt: '2026-12-08T03:00:00Z', after: before },
        { id: '99000000-0000-4000-8000-000000000002', interviewId: sample.id, actorId, action: 'rescheduled', createdAt: '2026-12-09T08:00:00Z', before, after: sample },
        { id: '99000000-0000-4000-8000-000000000003', interviewId: sample.id, actorId: sample.candidate!.id, action: 'accepted', createdAt: '2026-12-10T02:00:00Z', after: sample },
        { id: '99000000-0000-4000-8000-000000000004', interviewId: sample.id, actorId, action: 'result_recorded', createdAt: '2026-12-11T15:50:00Z', after: sample },
    ] } }));
}

test('appointment links open a reloadable detail page and restore the complete calendar context', async ({ page }) => {
    await mkdir(directory, { recursive: true }); await present(page);
    const state = new URLSearchParams({ date: '2026-12-11', view: 'agenda', filter: 'completed', jobId: sample.jobId!, from: '2026-12-01', to: '2026-12-20', q: 'Minh' });
    await page.goto(`/recruiter/interviews?${state}`);
    const link = page.locator('.iw-appointment-open'); await expect(link).toHaveCount(1);
    await expect(page.locator('.iw-agenda-date')).toContainText('1 buổi phỏng vấn');
    await page.screenshot({ path: resolve(directory, 'calendar-agenda-completed.png'), fullPage: true, animations: 'disabled' });
    await link.click(); await expect(page).toHaveURL(new RegExp(`/recruiter/interviews/${sample.id}\\?`));
    await page.reload(); await expect(page.getByRole('heading', { name: sample.candidate!.fullName, exact: true })).toBeVisible();
    await expect(page.locator('.iw-detail-name')).toContainText('Đã hoàn thành');
    await expect(page.getByRole('dialog')).toHaveCount(0); await expect(page.getByRole('button', { name: 'Đóng hộp thoại' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Đổi lịch', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Hủy lịch', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Lịch phỏng vấn', exact: true })).toHaveAttribute('href', /date=2026-12-11/);
    await page.getByRole('link', { name: 'Lịch phỏng vấn', exact: true }).click();
    await expect(page).toHaveURL(url => url.pathname === '/recruiter/interviews' && url.searchParams.get('date') === '2026-12-11');
    const restored = new URL(page.url()).searchParams; for (const [key, value] of state) expect(restored.get(key)).toBe(value);
    await page.goto(`/recruiter/interviews/${sample.id}`);
    await expect(page.getByRole('link', { name: 'Lịch phỏng vấn', exact: true })).toHaveAttribute('href', '/recruiter/interviews');
    await page.getByRole('tab', { name: 'Thông tin', exact: true }).focus(); await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Đánh giá & ghi chú', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('tab', { name: 'Đánh giá & ghi chú', exact: true })).toHaveAttribute('aria-selected', 'true');
});

test('direct detail handles loading and access errors without exposing interview data', async ({ page }) => {
    await present(page);
    let release: () => void = () => {};
    const pending = new Promise<void>(resolve => { release = resolve; });
    const endpoint = `**/api/bff/recruiter/interviews/${sample.id}`;
    await page.route(endpoint, async route => { await pending; await route.fulfill({ status: 403, json: { error: { code: 'FORBIDDEN', message: 'private detail' } } }); });
    await page.goto(`/recruiter/interviews/${sample.id}`);
    await expect(page.getByRole('status').filter({ hasText: 'Đang tải lịch phỏng vấn' })).toBeVisible(); release();
    await expect(page.locator('.iw-detail-page').getByRole('alert')).toContainText('Bạn không có quyền');
    await expect(page.locator('.iw-detail-page')).not.toContainText(sample.resultNote!);
    await expect(page.locator('.iw-detail-page')).not.toContainText('private detail');
    await expect(page.getByRole('tab')).toHaveCount(0);
    await page.unroute(endpoint); await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await expect(page.getByRole('heading', { name: sample.candidate!.fullName, exact: true })).toBeVisible();
});

test('exports the same interview in all three desktop tabs and mobile information', async ({ page }) => {
    await mkdir(directory, { recursive: true }); await present(page);
    await page.setViewportSize({ width: 1440, height: 1080 }); await page.goto(`/recruiter/interviews/${sample.id}`);
    const panel = page.getByRole('tabpanel');
    await expect(panel).toContainText('minhanh@example.test'); await expect(panel).toContainText('22:43–22:45');
    await expect(panel).not.toContainText('Người phỏng vấn');
    await expect(panel.locator('.iw-detail-duration')).toHaveText('Thời lượng: 2 phút');
    await expect(panel.locator('.iw-round-progress')).toContainText('Buổi phỏng vấn đã hoàn thành');
    await expect(panel.locator('.iw-round-progress')).toContainText('Đạt yêu cầu');
    await expect(panel.locator('.iw-preserve')).toHaveText(sample.message!);
    await expect(page.getByRole('button', { name: 'Xem CV', exact: true })).toHaveCount(1);
    await expect(page.locator('.recruiter-user')).not.toContainText(/Đang tải|Đang kiểm tra/);
    await page.screenshot({ path: resolve(directory, 'detail-information-desktop.png'), fullPage: true, animations: 'disabled' });
    for (const width of [1280, 1920]) {
        await page.setViewportSize({ width, height: 1000 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const main = await page.locator('.iw-detail-main').boundingBox(), aside = await page.locator('.iw-detail-aside').boundingBox();
        expect(main!.x + main!.width).toBeLessThan(aside!.x);
    }
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.getByRole('tab', { name: 'Đánh giá & ghi chú', exact: true }).click();
    await expect(page.getByLabel('Ghi chú nội bộ')).toHaveValue(sample.resultNote!);
    await expect(page.getByRole('radio', { name: 'Đạt yêu cầu' })).toBeChecked();
    await page.screenshot({ path: resolve(directory, 'detail-evaluation-desktop.png'), fullPage: true, animations: 'disabled' });
    await page.getByRole('tab', { name: 'Lịch sử', exact: true }).click();
    await expect(page.locator('.iw-history-day')).toHaveCount(4);
    await expect(page.locator('.iw-history-day').first()).toContainText('Ghi kết quả phỏng vấn');
    await expect(page.locator('.iw-history-change')).toContainText('14:00, 17/12/2026');
    await expect(page.locator('.iw-history-change')).toContainText('22:43, 11/12/2026');
    await expect(page.locator('.iw-history')).toContainText('Phản hồi: Đã xác nhận');
    await page.screenshot({ path: resolve(directory, 'detail-history-desktop.png'), fullPage: true, animations: 'disabled' });
    await page.setViewportSize({ width: 375, height: 960 }); await page.getByRole('tab', { name: 'Thông tin', exact: true }).click();
    await expect(page.locator('.iw-candidate-card')).toBeVisible();
    await page.locator('.recruiter-app').screenshot({ path: resolve(directory, 'detail-information-mobile.png'), animations: 'disabled' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Sao chép liên kết', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Đã sao chép liên kết.' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(sample.meetingUrl);
    await page.getByRole('button', { name: 'Sao chép email', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('minhanh@example.test');
    await page.getByRole('button', { name: 'Sao chép số điện thoại', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('090 123 4567');
});

test('late short events and a 45 minute appointment stay readable and separate in day and week', async ({ page }) => {
    const items = [
        { ...sample, id: '94000000-0000-4000-8000-000000000001', startTime: '2026-12-11T15:43:00Z', endTime: '2026-12-11T15:45:00Z' },
        { ...sample, id: '94000000-0000-4000-8000-000000000002', startTime: '2026-12-11T15:46:00Z', endTime: '2026-12-11T15:48:00Z' },
        { ...sample, id: '94000000-0000-4000-8000-000000000003', startTime: '2026-12-11T14:00:00Z', endTime: '2026-12-11T14:45:00Z' },
    ];
    await mkdir(directory, { recursive: true }); await present(page, items);
    for (const view of ['day', 'week']) {
        await page.goto(`/recruiter/interviews?date=2026-12-11&view=${view}`);
        const events = page.locator('.iw-time-event'); await expect(events).toHaveCount(3);
        const first = page.locator(`[data-interview-id="${items[0].id}"]`), second = page.locator(`[data-interview-id="${items[1].id}"]`);
        expect(await first.evaluate(element => parseFloat((element as HTMLElement).style.top))).toBeCloseTo((22 * 60 + 43 - 8 * 60) * (view === 'day' ? 160 : 56) / 60 + 2, 1);
        const a = await first.boundingBox(), b = await second.boundingBox(); expect(a!.height).toBe(view === 'day' ? 156 : 64);
        expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
        await expect(first).toContainText('22:43–22:45'); await expect(events.filter({ hasText: '21:00–21:45' })).toHaveCount(1);
        const scroll = page.locator('.iw-time-scroll'); await scroll.evaluate(element => { element.scrollTop = element.scrollHeight; });
        await first.getByRole('link').scrollIntoViewIfNeeded();
        const card = await first.boundingBox(), viewport = await scroll.boundingBox();
        expect(card!.y).toBeGreaterThanOrEqual(viewport!.y); expect(card!.y + card!.height).toBeLessThanOrEqual(viewport!.y + viewport!.height);
        await first.getByRole('link').focus();
        const preview = view === 'week' ? page.getByRole('dialog') : page.getByRole('tooltip');
        await expect(preview).toContainText(sample.candidate!.fullName);
        await expect(preview).toContainText('22:43–22:45');
        await page.keyboard.press('Escape');
        await page.screenshot({ path: resolve(directory, `calendar-short-${view}.png`), fullPage: true, animations: 'disabled' });
        await first.getByRole('link').click(); await expect(page).toHaveURL(new RegExp(`/recruiter/interviews/${items[0].id}\\?`));
        await page.getByRole('link', { name: 'Lịch phỏng vấn', exact: true }).click(); await expect(page).toHaveURL(new RegExp(`view=${view}`));
    }
});

test('month event cards show status, keep time visible, offer tooltips and retain overflow navigation', async ({ page }) => {
    const items = Array.from({ length: 4 }, (_, index) => ({ ...sample, id: `93000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`, startTime: `2026-12-11T${String(12 + index).padStart(2, '0')}:43:00Z`, endTime: `2026-12-11T${String(12 + index).padStart(2, '0')}:45:00Z` }));
    await present(page, items); await page.goto('/recruiter/interviews?date=2026-12-11&view=month');
    const events = page.locator('.iw-month-event'); await expect(events).toHaveCount(2);
    await expect(events.first()).toContainText('19:43'); await expect(events.first()).toContainText('Đã hoàn thành');
    expect((await events.first().boundingBox())!.height).toBe(70);
    await expect(page.getByRole('button', { name: '+2 lịch khác', exact: true })).toBeVisible();
    await events.first().focus(); await expect(page.getByRole('dialog')).toContainText(sample.jobTitle!);
    await page.keyboard.press('Escape'); await page.screenshot({ path: resolve(directory, 'calendar-month-cards.png'), fullPage: true, animations: 'disabled' });
    await events.first().click(); await expect(page).toHaveURL(new RegExp(`/recruiter/interviews/${items[0].id}\\?`));
});
