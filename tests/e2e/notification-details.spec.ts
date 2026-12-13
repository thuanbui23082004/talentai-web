import { test as base, expect, type Page } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';
import type { Notification } from '../../src/features/notifications/types';

const test = base.extend<{ candidateLogin: void }, { candidateAuth: void }>({
    candidateAuth: [async ({ browserName }, runFixture) => { void browserName; const stop = await startSubscriptionAuthServer({ role: 'CANDIDATE', isolateAccounts: true }); try { await runFixture(); } finally { await stop(); } }, { scope: 'worker', auto: true }],
    candidateLogin: [async ({ page, candidateAuth }, runFixture) => { void candidateAuth; expect((await page.request.post('/api/bff/auth/login', { data: { email: 'notification-detail@example.test', password: 'TalentAI2026!', role: 'candidate' } })).ok()).toBe(true); await runFixture(); }, { auto: true }],
});
const notificationId = '99000000-0000-4000-8000-000000000001';
const body = 'Thông tin trước thay đổi: 14:00–15:00, 11/12/2026.\nThông tin hiện tại: 09:00–10:00, 17/12/2026.\n' + 'Vui lòng chuẩn bị nội dung trao đổi và xác nhận thời gian tham gia. '.repeat(50);

async function setup(page: Page) {
    let items: Notification[] = [{ id: notificationId, type: 'interview_updated', title: 'Cập nhật lịch phỏng vấn: Frontend Developer (Junior)', body, isRead: false, createdAt: '2026-12-11T03:00:00Z', data: { interviewId: 'b0000000-0000-4000-8000-000000000001' } }];
    let writes = 0, failRead = false, minimalResponse = false, held: Promise<void> | undefined;
    let release = () => {};
    await page.route('**/api/bff/notifications/unread-count', route => route.fulfill({ json: { count: items.filter(item => !item.isRead).length } }));
    await page.route('**/api/bff/notifications?*', route => {
        const unread = new URL(route.request().url()).searchParams.get('isRead') === 'false';
        const visible = items.filter(item => !unread || !item.isRead);
        return route.fulfill({ json: { items: visible, meta: { page: 1, pageSize: 10, totalItems: visible.length, totalPages: visible.length ? 1 : 0 } } });
    });
    await page.route('**/api/bff/notifications/*/read', async route => {
        writes++; await held;
        if (failRead) return route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } });
        items = items.map(item => ({ ...item, isRead: true }));
        const item = items[0];
        return route.fulfill({ json: minimalResponse ? { id: item.id, type: item.type, title: item.title, isRead: item.isRead, createdAt: item.createdAt } : item });
    });
    return { writes: () => writes, omitBody: () => { minimalResponse = true; }, fail: (value: boolean) => { failRead = value; }, hold: () => { held = new Promise<void>(resolve => { release = resolve; }); }, release: () => release() };
}

test('compact rows open full details on the right and only the detail action leaves the list', async ({ page }, info) => {
    const state = await setup(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/candidate/notifications');
    const row = page.locator(`#notification-${notificationId}`);
    await expect(row).toBeVisible();
    const preview = row.locator('.notification-preview');
    expect(await preview.evaluate(element => element.clientHeight <= 40 && element.scrollHeight > element.clientHeight)).toBe(true);
    await row.click();
    const detail = page.getByRole('complementary', { name: 'Chi tiết thông báo', exact: true });
    await expect(detail).toBeVisible(); await expect(detail.locator('.notification-detail-body')).toHaveText(body);
    await expect(page).toHaveURL(/candidate\/notifications\?notification=/);
    expect(new URL(page.url()).pathname).toBe('/candidate/notifications');
    const left = await page.getByRole('region', { name: 'Danh sách thông báo', exact: true }).boundingBox();
    const right = await detail.boundingBox(); expect(right!.x).toBeGreaterThan(left!.x + left!.width);
    await expect.poll(state.writes).toBe(1); await expect(detail).toContainText('Đã đọc');
    await expect(detail).toBeFocused();
    await expect(detail.locator('.notification-detail-body')).toHaveCSS('white-space', 'pre-wrap');
    await page.screenshot({ path: info.outputPath('notification-detail-desktop.png'), animations: 'disabled' });
    const close = detail.getByRole('button', { name: 'Đóng chi tiết', exact: true });
    const before = await close.boundingBox();
    await detail.locator('.notification-detail-scroll').evaluate(element => { element.scrollTop = element.scrollHeight; });
    expect((await close.boundingBox())!.y).toBe(before!.y);
    await expect(detail.getByRole('link', { name: 'Xem lịch phỏng vấn', exact: true })).toBeInViewport();
    await page.keyboard.press('Escape'); await expect(detail).toBeHidden(); await expect(row).toBeFocused();
    await row.press('Enter'); await detail.getByRole('link', { name: 'Xem lịch phỏng vấn', exact: true }).click();
    await expect(page).toHaveURL(/candidate\/interviews\/b0000000-0000-4000-8000-000000000001$/);
});

test('mobile opens a readable detail dialog and restores keyboard focus when closed', async ({ page }, info) => {
    await setup(page); await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/candidate/notifications?notification=${notificationId}`);
    const detail = page.getByRole('dialog', { name: 'Chi tiết thông báo', exact: true });
    await expect(detail.locator('.notification-detail-body')).toHaveText(body);
    expect(await detail.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('notification-detail-mobile.png'), animations: 'disabled' });
    await detail.locator('.notification-detail-dialog-body').evaluate(element => { element.scrollTop = element.scrollHeight; });
    await expect(detail.getByRole('link', { name: 'Xem lịch phỏng vấn', exact: true })).toBeInViewport();
    await page.keyboard.press('Escape'); await expect(detail).toBeHidden();
    await expect(page.locator(`#notification-${notificationId}`)).toBeFocused();
    await expect(page).not.toHaveURL(/notification=/);
});

test('opening an unread item keeps its detail after the unread list refetches', async ({ page }) => {
    const state = await setup(page); state.omitBody(); await page.goto('/candidate/notifications');
    await page.getByRole('button', { name: /^Chưa đọc/ }).click();
    await page.locator(`#notification-${notificationId}`).click();
    const detail = page.getByRole('complementary', { name: 'Chi tiết thông báo', exact: true });
    await expect(page.getByText('Bạn đã đọc hết thông báo', { exact: true })).toBeVisible();
    await expect(detail.locator('.notification-detail-body')).toHaveText(body);
    await expect(detail).toContainText('Đã đọc'); expect(state.writes()).toBe(1);
});

test('read errors keep the content and closing before a response never reopens details', async ({ page }) => {
    const state = await setup(page); state.fail(true); await page.goto('/candidate/notifications');
    const row = page.locator(`#notification-${notificationId}`); await row.click();
    await expect(page.getByRole('heading', { name: 'Chưa thể đánh dấu đã đọc', exact: true })).toBeVisible();
    const detail = page.getByRole('complementary', { name: 'Chi tiết thông báo', exact: true });
    await expect(detail.locator('.notification-detail-body')).toHaveText(body);
    state.fail(false); state.hold(); await row.click();
    await detail.getByRole('button', { name: 'Đóng chi tiết', exact: true }).click();
    state.release(); await expect(detail).toBeHidden();
    await expect(page).not.toHaveURL(/notification=/);
    await expect(row).toContainText('Đã đọc');
    await expect(detail).toBeHidden();
});
