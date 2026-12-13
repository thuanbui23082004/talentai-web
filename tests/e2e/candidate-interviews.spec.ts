import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test as base, expect } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';
import { mockCandidateInterviews } from '../../src/mocks/fixtures/candidate-interviews';

const test = base.extend<{ candidateLogin: void }, { candidateAuth: void }>({
    candidateAuth: [async ({ browserName }, runTests) => { void browserName; const stop = await startSubscriptionAuthServer({ role: 'CANDIDATE', displayName: 'Nguyễn Minh Anh', isolateAccounts: true }); try { await runTests(); } finally { await stop(); } }, { scope: 'worker', auto: true }],
    candidateLogin: [async ({ page, candidateAuth }, use) => { void candidateAuth; await page.clock.setFixedTime(new Date('2026-12-13T03:00:00Z')); expect((await page.request.post('/api/bff/auth/login', { data: { email: 'candidate-interview@example.test', password: 'TalentAI2026!', role: 'candidate' } })).ok()).toBe(true); await use(); }, { auto: true }],
});
const directory = resolve('artifacts/candidate-interviews');
const first = mockCandidateInterviews[0], revised = mockCandidateInterviews[2];

test('candidate views reuse recruiter cards with job titles and company logos without recruiter actions', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    const title = 'Senior Frontend Developer (React / Next.js) · Sản phẩm doanh nghiệp';
    const companyName = 'ZaloPay', logo = '/payment-logos/zalopay.svg';
    const item = { ...first, jobTitle: title, company: { ...first.company!, name: companyName }, candidate: { id: '97000000-0000-4000-8000-000000000001', fullName: 'Nguyễn Minh Anh' } };
    const meta = { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 };
    let imageReads = 0;
    await page.route('**/api/bff/candidate/interviews?*', route => route.fulfill({ json: { items: [item], meta } }));
    await page.route(`**/api/bff/candidate/interviews/${item.id}`, route => route.fulfill({ json: item }));
    await page.route('**/api/bff/candidate/application-tracking?*', route => {
        if (new URL(route.request().url()).searchParams.get('pageSize') === '100') imageReads++;
        return route.fulfill({ json: { items: [{ id: item.applicationId, jobId: item.jobId, resumeId: '98000000-0000-4000-8000-000000000001', status: 'interview_scheduled', version: 0, appliedAt: '2026-12-10T03:00:00Z', updatedAt: '2026-12-10T03:00:00Z', jobTitle: title, companyName, companyLogoUrl: logo }], meta } });
    });
    await page.goto('/candidate/interviews?date=2026-12-14');
    const main = page.getByRole('main');
    const row = main.locator('.iw-rich-appointment');
    await expect(row.locator('.iw-rich-person strong')).toHaveText(title);
    await expect(row.locator('.iw-rich-role')).toHaveText(companyName);
    await expect(row.locator('img')).toHaveAttribute('src', logo);
    await expect.poll(() => row.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(row).not.toContainText(item.candidate.fullName);
    await page.screenshot({ path: resolve(directory, 'shared-desktop-agenda.png'), fullPage: true, animations: 'disabled' });
    await main.getByRole('button', { name: 'Ngày', exact: true }).click();
    const event = main.locator('.iw-day-event');
    await expect(event.locator('.iw-day-event-heading>strong')).toHaveText(title);
    await expect(event.locator('.iw-day-event-person')).toContainText(companyName);
    await expect(event.locator('img')).toHaveAttribute('src', logo);
    await expect(event).not.toContainText(item.candidate.fullName);
    await page.screenshot({ path: resolve(directory, 'shared-desktop-day.png'), fullPage: true, animations: 'disabled' });
    for (const view of ['Tuần', 'Tháng']) {
        await main.getByRole('button', { name: view, exact: true }).click();
        const card = main.locator(view === 'Tuần' ? '.iw-week-event .iw-grid-card-open' : '.iw-month-modern .iw-grid-card-open');
        await expect(card).toContainText(title); await expect(card).toContainText(companyName);
        await expect(card.locator('img')).toHaveAttribute('src', logo);
        await card.focus();
        const preview = page.getByRole('dialog', { name: title, exact: true });
        await expect(preview).toBeVisible(); await expect(preview).toContainText(companyName);
        await expect(preview.locator('img')).toHaveAttribute('src', logo);
        await expect(preview).not.toContainText(item.candidate.fullName);
        await expect(preview.getByRole('button', { name: 'Sao chép liên kết', exact: true })).toHaveCount(0);
        await page.screenshot({ path: resolve(directory, view === 'Tuần' ? 'shared-desktop-week.png' : 'shared-desktop-month.png'), fullPage: true, animations: 'disabled' });
        await page.keyboard.press('Escape');
    }
    expect(imageReads).toBe(1);
    await expect(main.locator('.iw-event-drag-handle')).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Đặt lịch', exact: true })).toHaveCount(0);
    await main.getByRole('button', { name: 'Danh sách', exact: true }).click();
    await page.setViewportSize({ width: 375, height: 960 });
    await expect(row.locator('img')).toHaveAttribute('src', logo);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: resolve(directory, 'shared-mobile-agenda.png'), fullPage: true, animations: 'disabled' });
    for (const view of ['Ngày', 'Tuần', 'Tháng']) {
        await main.getByRole('button', { name: view, exact: true }).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(main.locator('.iw-event-drag-handle')).toHaveCount(0);
    }
    await main.getByRole('button', { name: 'Danh sách', exact: true }).click();
    await row.locator('a').click();
    await expect(main.locator('.ci-detail-heading h1')).toHaveText(title);
    await expect(main.locator('.ci-detail-heading img')).toHaveAttribute('src', logo);
    await expect(main.getByRole('button', { name: 'Xác nhận tham gia', exact: true })).toBeVisible();
});

test('calendar workspace uses recruiter spacing, internal scrolling and seven visible desktop month columns', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    const items = Array.from({ length: 18 }, (_, index) => ({ ...first, id: `99000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}` }));
    await page.route('**/api/bff/candidate/interviews?*', route => route.fulfill({ json: { items, meta: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } } }));
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1660, height: 900 }, { width: 375, height: 812 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/candidate/interviews?date=2026-12-14');
        await expect(page.locator('.ci-workspace .iw-rich-appointment')).toHaveCount(18);
        const main = await page.locator('#candidate-content').boundingBox();
        const workspace = await page.locator('.ci-workspace').boundingBox();
        expect(workspace!.x - main!.x).toBe(viewport.width > 900 ? 24 : 16);
        expect(workspace!.y - main!.y).toBe(viewport.width > 900 ? 20 : 14);
        expect(main!.x + main!.width - workspace!.x - workspace!.width).toBe(viewport.width > 900 ? 24 : 16);
        const agenda = page.locator('.ci-workspace .iw-agenda');
        const toolbar = page.locator('.ci-workspace .iw-topbar');
        const before = await toolbar.boundingBox();
        await agenda.evaluate(element => { element.scrollTop = element.scrollHeight; });
        await expect(page.locator('.ci-workspace .iw-rich-appointment').last()).toBeInViewport();
        expect((await toolbar.boundingBox())!.y).toBe(before!.y);
        expect(await agenda.evaluate(element => element.scrollTop > 0)).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
        if (viewport.width > 900) {
            await page.getByRole('main').getByRole('button', { name: 'Tháng', exact: true }).click();
            const calendar = page.locator('.ci-workspace .iw-month-scroll');
            expect(await calendar.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
            const lastDay = await page.locator('.ci-workspace .iw-month-weekdays>span').last().boundingBox();
            const region = await page.locator('.ci-workspace .iw-main-calendar').boundingBox();
            expect(lastDay!.x + lastDay!.width).toBeLessThanOrEqual(region!.x + region!.width);
            await page.screenshot({ path: resolve(directory, `workspace-month-${viewport.width}.png`), animations: 'disabled' });
            await page.getByRole('button', { name: 'Thu gọn sidebar', exact: true }).click();
            await expect(page.locator('#candidate-desktop-sidebar')).toHaveCSS('width', '80px');
            expect(await calendar.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
            await page.getByRole('button', { name: 'Mở rộng sidebar', exact: true }).click();
            await expect(page.locator('#candidate-desktop-sidebar')).toHaveCSS('width', '252px');
        } else {
            await agenda.evaluate(element => { element.scrollTop = 0; });
            await page.screenshot({ path: resolve(directory, 'workspace-mobile-agenda.png'), animations: 'disabled' });
        }
    }
});

test('shared range toolbar filters dates, restores them from detail and recovers invalid input', async ({ page }) => {
    await page.goto('/candidate/interviews?date=2026-12-13');
    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Khoảng ngày', exact: true }).click();
    await page.getByRole('button', { name: 'Từ ngày', exact: true }).click();
    await page.getByRole('group', { name: 'Danh sách ngày', exact: true }).getByRole('button', { name: '14/12/2026', exact: true }).click();
    await page.getByRole('button', { name: 'Đến ngày', exact: true }).click();
    await page.getByRole('group', { name: 'Danh sách ngày', exact: true }).getByRole('button', { name: '15/12/2026', exact: true }).click();
    await page.locator('.iw-range-popover').getByRole('button', { name: 'Xong', exact: true }).click();
    await expect(main.locator('.iw-rich-appointment')).toHaveCount(2);
    await main.locator('.iw-rich-appointment-open').first().click();
    await expect(main.locator('.ci-detail')).toBeVisible();
    expect(await page.locator('body').evaluate(element => getComputedStyle(element).overflow)).not.toBe('hidden');
    await main.getByRole('link', { name: 'Lịch phỏng vấn', exact: true }).click();
    await expect(page).toHaveURL(/from=2026-12-14/); await expect(page).toHaveURL(/to=2026-12-15/);
    await expect(main.locator('.iw-rich-appointment')).toHaveCount(2);
    await main.getByRole('button', { name: 'Khoảng ngày', exact: true }).click();
    await page.getByRole('button', { name: 'Đến ngày', exact: true }).click();
    await page.getByRole('group', { name: 'Danh sách ngày', exact: true }).getByRole('button', { name: '12/12/2026', exact: true }).click();
    await expect(page.locator('.iw-range-popover').getByRole('alert')).toBeVisible();
    await page.locator('.iw-range-popover').getByRole('button', { name: 'Đặt lại', exact: true }).click();
    await expect(page).not.toHaveURL(/from=|to=/);
    await page.goto('/candidate/interviews?date=2026-12-13&from=invalid');
    await expect(main.getByRole('alert')).toContainText('Khoảng ngày không hợp lệ');
    await main.getByRole('button', { name: 'Đặt lại', exact: true }).click();
    await expect(main.locator('.iw-rich-appointment')).toHaveCount(6);
});

test('candidate calendar supports all views and confirms the current invitation with versioned API data', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    await page.goto('/candidate/interviews?date=2026-12-13');
    const main = page.getByRole('main'); await expect(main.locator('.iw-appointment')).toHaveCount(6);
    await expect(page.getByRole('navigation', { name: 'Menu ứng viên', exact: true }).getByRole('link', { name: 'Lịch phỏng vấn', exact: true })).toBeVisible();
    await expect(main.getByRole('region', { name: 'Lời mời cần phản hồi' })).toContainText('2 lời mời');
    await expect(main.locator('.iw-appointment').first()).toContainText(revised.jobTitle!);
    await expect(main.getByRole('button', { name: 'Đặt lịch', exact: true })).toHaveCount(0);
    await page.screenshot({ path: resolve(directory, 'desktop-list.png'), fullPage: true, animations: 'disabled' });
    await main.getByRole('button', { name: 'Tháng', exact: true }).click(); await expect(main.locator('.iw-month-cell')).toHaveCount(42);
    await page.screenshot({ path: resolve(directory, 'desktop-month.png'), fullPage: true, animations: 'disabled' });
    await main.getByRole('button', { name: 'Tuần', exact: true }).click(); await expect(main.locator('.iw-week-view')).toBeVisible();
    await main.getByRole('button', { name: 'Ngày', exact: true }).click(); await expect(main.locator('.iw-day-view')).toBeVisible();
    await main.getByRole('button', { name: 'Chọn ngày 14/12/2026', exact: true }).click();
    await expect(main.locator('.iw-time-event')).toHaveCount(1);
    await page.screenshot({ path: resolve(directory, 'desktop-day.png'), fullPage: true, animations: 'disabled' });
    await main.getByRole('button', { name: 'Tuần', exact: true }).click(); await expect(main.locator('.iw-time-event')).toHaveCount(5);
    await page.screenshot({ path: resolve(directory, 'desktop-week.png'), fullPage: true, animations: 'disabled' });
    await main.getByRole('button', { name: 'Ngày', exact: true }).click();
    await expect(main.getByRole('button', { name: 'Ngày', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(main.locator('.iw-time-event')).toHaveCount(1);
    await main.locator('.iw-time-event-open').click();
    await expect(page).toHaveURL(new RegExp(`/candidate/interviews/${first.id}\\?`));
    await page.reload(); await expect(main.getByRole('heading', { name: first.jobTitle!, exact: true })).toBeVisible();
    await page.screenshot({ path: resolve(directory, 'desktop-detail-pending.png'), fullPage: true, animations: 'disabled' });
    await main.getByRole('button', { name: 'Xác nhận tham gia', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Xác nhận tham gia phỏng vấn', exact: true });
    const saved = page.waitForResponse(response => response.url().endsWith(`/${first.id}/respond`) && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Xác nhận tham gia', exact: true }).click();
    const response = await saved; expect(response.status()).toBe(200);
    expect(response.request().postDataJSON()).toEqual({ response: 'accepted', version: 0, invitationRevision: 1 });
    expect(response.request().headers()['idempotency-key']).toMatch(/^[\da-f-]{36}$/i);
    await expect(dialog).toBeHidden(); await expect(main.locator('.ci-detail-heading')).toContainText('Đã xác nhận');
    await expect(main.getByRole('link', { name: 'Tham gia phỏng vấn', exact: true })).toHaveAttribute('href', first.meetingUrl!);
    const downloaded = page.waitForEvent('download'); await main.getByRole('button', { name: 'Thêm vào lịch', exact: true }).click();
    const download = await downloaded; expect(download.suggestedFilename()).toContain('.ics');
    expect(await readFile((await download.path())!, 'utf8')).toContain('DTSTART:20261214T020000Z');
    await page.screenshot({ path: resolve(directory, 'desktop-detail-accepted.png'), fullPage: true, animations: 'disabled' });
    await main.getByRole('link', { name: 'Lịch phỏng vấn', exact: true }).click(); await expect(page).toHaveURL(/date=2026-12-14&view=day/);
});

test('declining preserves the application status and persists the optional reason', async ({ page }) => {
    const tracking = `/api/bff/candidate/application-tracking/${revised.applicationId}`;
    const beforeResponse = await page.request.get(tracking); expect(beforeResponse.status()).toBe(200);
    const before = await beforeResponse.json(); expect(typeof before.status).toBe('string');
    await page.goto(`/candidate/interviews/${revised.id}`); await page.getByRole('main').getByRole('button', { name: 'Từ chối lời mời', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Từ chối lời mời phỏng vấn', exact: true });
    await dialog.getByLabel('Lý do từ chối').fill('Tôi chưa sắp xếp được thời gian vào ngày này.');
    await page.screenshot({ path: resolve(directory, 'decline-invitation.png'), fullPage: true, animations: 'disabled' });
    const saved = page.waitForResponse(response => response.url().endsWith(`/${revised.id}/respond`));
    await dialog.getByRole('button', { name: 'Gửi phản hồi', exact: true }).click(); expect((await saved).status()).toBe(200);
    await expect(page.getByRole('main').locator('.ci-detail-heading')).toContainText('Đã từ chối');
    await page.reload(); await expect(page.getByRole('main')).toContainText('Tôi chưa sắp xếp được thời gian vào ngày này.');
    const afterResponse = await page.request.get(tracking); expect(afterResponse.status()).toBe(200);
    const after = await afterResponse.json(); expect(after.status).toBe(before.status);
    await expect(page.getByRole('main').getByRole('button', { name: 'Xác nhận tham gia', exact: true })).toHaveCount(0);
});

test('stale invitation requires an explicit review and keeps the entered reason', async ({ page }) => {
    const fresh = { ...revised, version: revised.version + 1, invitationRevision: revised.invitationRevision + 1, startTime: '2026-12-18T04:00:00Z', endTime: '2026-12-18T05:00:00Z' };
    await page.goto(`/candidate/interviews/${revised.id}`); await page.getByRole('main').getByRole('button', { name: 'Từ chối lời mời', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Từ chối lời mời phỏng vấn', exact: true }); await dialog.getByLabel('Lý do từ chối').fill('Giữ nội dung đang nhập.');
    const submitted: { version: number; invitationRevision: number; reason: string }[] = [];
    await page.route(`**/candidate/interviews/${revised.id}/respond`, route => {
        submitted.push(route.request().postDataJSON());
        return submitted.length === 1 ? route.fulfill({ status: 409, json: { error: { code: 'STALE_INVITATION', message: 'private failure' } } }) : route.fulfill({ json: { ...fresh, version: fresh.version + 1, invitationStatus: 'declined' } });
    });
    await dialog.getByRole('button', { name: 'Gửi phản hồi', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('vừa cập nhật lịch'); await expect(dialog.getByLabel('Lý do từ chối')).toHaveValue('Giữ nội dung đang nhập.');
    await expect(dialog.getByRole('button', { name: 'Gửi phản hồi', exact: true })).toBeDisabled(); expect(submitted).toHaveLength(1);
    const detailEndpoint = `**/api/bff/candidate/interviews/${revised.id}`;
    await page.route(detailEndpoint, route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }));
    await dialog.getByRole('button', { name: 'Tải lịch mới nhất', exact: true }).click();
    await expect(dialog.getByLabel('Lý do từ chối')).toHaveValue('Giữ nội dung đang nhập.');
    await expect(dialog.getByRole('alert').last()).toContainText('tạm gián đoạn');
    await page.unroute(detailEndpoint);
    await page.route(detailEndpoint, route => route.fulfill({ json: fresh }));
    await dialog.getByRole('button', { name: 'Tải lịch mới nhất', exact: true }).click();
    await expect(dialog).toContainText('11:00–12:00');
    await expect(dialog.getByRole('button', { name: 'Gửi phản hồi', exact: true })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Tôi đã kiểm tra lịch mới', exact: true }).click();
    await dialog.getByRole('button', { name: 'Gửi phản hồi', exact: true }).click(); await expect(dialog).toBeHidden();
    expect(submitted[1]).toMatchObject({ version: fresh.version, invitationRevision: fresh.invitationRevision, reason: 'Giữ nội dung đang nhập.' });
});

test('calendar recovers from errors and distinguishes no search matches and an empty month', async ({ page }) => {
    await page.route('**/api/bff/candidate/interviews?*', route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'private SQL' } } }));
    await page.goto('/candidate/interviews'); const main = page.getByRole('main');
    await expect(main.getByRole('alert')).toContainText('tạm gián đoạn'); await expect(main).not.toContainText('private SQL');
    await page.unroute('**/api/bff/candidate/interviews?*'); await main.getByRole('button', { name: 'Thử lại', exact: true }).click(); await expect(main.locator('.iw-appointment')).toHaveCount(6);
    await main.getByRole('searchbox', { name: 'Tìm vị trí, doanh nghiệp hoặc vòng phỏng vấn' }).fill('khong-co-lich-nay');
    await expect(main.getByText('Không có lịch phù hợp', { exact: true })).toBeVisible(); await main.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
    await main.getByRole('button', { name: 'Khoảng sau', exact: true }).click(); await expect(main.getByText('Chưa có lịch phỏng vấn', { exact: true })).toBeVisible();
});

test('mobile calendar, date picker, filters and detail stay usable at 375px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 960 }); await page.goto('/candidate/interviews?date=2026-12-13');
    const main = page.getByRole('main'); await expect(main.locator('.iw-appointment')).toHaveCount(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Mở menu ứng viên', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Menu ứng viên', exact: true }).getByRole('link', { name: 'Lịch phỏng vấn', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.screenshot({ path: resolve(directory, 'mobile-list.png'), fullPage: true, animations: 'disabled' });
    await main.locator('.ci-date-button').click(); await expect(page.getByRole('dialog', { name: 'Chọn ngày phỏng vấn' })).toBeVisible();
    await page.getByRole('button', { name: 'Chọn ngày 14/12/2026', exact: true }).click(); await expect(page).toHaveURL(/date=2026-12-14/);
    await main.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
    await page.getByRole('combobox', { name: 'Trạng thái', exact: true }).click(); await page.getByRole('option', { name: 'Đã xác nhận', exact: true }).click();
    await page.getByRole('button', { name: 'Xem lịch', exact: true }).click(); await expect(main.locator('.iw-appointment')).toHaveCount(1);
    await main.locator('.iw-appointment-open').click(); await expect(main.getByRole('heading', { name: mockCandidateInterviews[1].jobTitle!, exact: true })).toBeVisible();
    await page.screenshot({ path: resolve(directory, 'mobile-detail.png'), fullPage: true, animations: 'disabled' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(main.getByRole('link', { name: 'Hồ sơ ứng tuyển', exact: true })).toBeVisible();
});

test('dashboard and application widgets and interview notifications lead into the candidate calendar', async ({ page }) => {
    await page.goto('/candidate/dashboard'); const widget = page.getByRole('region', { name: 'Phỏng vấn sắp tới', exact: true });
    await expect(widget.locator('.ci-upcoming-item')).toHaveCount(3);
    await widget.screenshot({ path: resolve(directory, 'desktop-upcoming-widget.png') });
    await widget.getByRole('link', { name: 'Xem lịch', exact: true }).click(); await expect(page).toHaveURL(/\/candidate\/interviews$/);
    await page.goto(`/candidate/applications/${first.applicationId}`); const applicationWidget = page.getByRole('region', { name: 'Phỏng vấn của hồ sơ', exact: true }); await expect(applicationWidget).toBeVisible();
    await expect(applicationWidget.locator('.ci-upcoming-item')).toHaveCount(3);
    await applicationWidget.screenshot({ path: resolve(directory, 'desktop-application-widget.png') });
    await page.route('**/api/bff/notifications?*', route => route.fulfill({ json: { items: [{ id: '99000000-0000-4000-8000-000000000010', type: 'interview_invited', title: 'Lời mời phỏng vấn mới', body: 'Kiểm tra lịch và xác nhận tham gia.', isRead: true, createdAt: '2026-12-13T02:00:00Z', data: { interviewId: first.id } }], meta: { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 } } }));
    await page.goto('/candidate/notifications'); await page.getByRole('link').filter({ hasText: 'Lời mời phỏng vấn mới' }).click(); await expect(page).toHaveURL(new RegExp(`/candidate/interviews/${first.id}$`));
});

test('all paginated invitations are visible and private routes require a session', async ({ page }) => {
    await page.route('**/api/bff/candidate/interviews?*', route => {
        const pageNumber = Number(new URL(route.request().url()).searchParams.get('page'));
        return route.fulfill({ json: { items: [mockCandidateInterviews[pageNumber - 1]], meta: { page: pageNumber, pageSize: 1, totalItems: 2, totalPages: 2 } } });
    });
    await page.goto('/candidate/interviews'); await expect(page.getByRole('main').locator('.iw-appointment')).toHaveCount(2);
    await page.context().clearCookies();
    expect((await page.request.get('/api/bff/candidate/interviews')).status()).toBe(401);
    await page.goto('/candidate/interviews'); await expect(page).toHaveURL(/\/login$/);
});
