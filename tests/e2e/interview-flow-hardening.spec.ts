import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, expect, selectScheduleFilter } from './interview-fixture';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';

test('shares calendar coverage, filters locally and loads real avatar URLs without per-card requests', async ({ page }) => {
    let calendarReads = 0, identityReads = 0;
    const avatar = '/interview-test-avatar.svg';
    await page.route('**/interview-test-avatar.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#5b21b6"/><circle cx="16" cy="12" r="6" fill="#fff"/><path d="M5 32a11 11 0 0 1 22 0" fill="#fff"/></svg>' }));
    await page.route('**/api/bff/recruiter/interviews?*', route => { calendarReads++; return route.fulfill({ json: { items: mockRecruiterInterviews, meta: { page: 1, pageSize: 100, totalItems: mockRecruiterInterviews.length, totalPages: 1 } } }); });
    await page.route('**/api/bff/recruiter/applications?*', async route => {
        identityReads++; const response = await route.fetch(); const data = await response.json();
        return route.fulfill({ json: { ...data, items: data.items.map((item: { candidate: object }) => ({ ...item, candidate: { ...item.candidate, avatarUrl: avatar } })) } });
    });
    await page.goto('/recruiter/interviews?date=2026-12-12&view=agenda');
    await expect(page.locator('.iw-appointment')).toHaveCount(8);
    const images = page.locator('.iw-appointment img'); await expect(images).toHaveCount(8); await expect(images.first()).toBeVisible();
    await expect(images.first()).toHaveAttribute('src', avatar);
    await selectScheduleFilter(page, 'Trạng thái', 'Đã xác nhận'); await expect(page.locator('.iw-appointment')).toHaveCount(2);
    expect(calendarReads).toBe(1); expect(identityReads).toBe(1);
    await mkdir(resolve('artifacts/interview-flow'), { recursive: true });
    await page.screenshot({ path: resolve('artifacts/interview-flow/recruiter-list.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 900 });
    await expect(images.first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: resolve('artifacts/interview-flow/recruiter-list-mobile.png'), fullPage: true });
});

test('keeps one idempotency key for identical retries and gives an edited creation a fresh key', async ({ page }) => {
    const keys: (string | undefined)[] = [];
    await page.route('**/api/bff/recruiter/interviews', route => {
        if (route.request().method() !== 'POST') return route.fallback();
        keys.push(route.request().headers()['idempotency-key']);
        return keys.length < 3 ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }) : route.fallback();
    });
    await page.goto('/recruiter/interviews?date=2027-02-15');
    await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
    const form = page.locator('.iw-form-dialog');
    await form.locator('#iw-job').click(); await form.locator('.iw-picker-row').filter({ hasText: 'Web Developer (React.js)' }).click();
    await form.locator('#iw-applicant').click(); await form.locator('.iw-picker-row').first().click();
    await form.locator('#iw-round').fill('Vòng kiểm tra khóa yêu cầu'); await form.locator('#iw-meeting').fill('https://meet.google.com/interview-test');
    await form.getByRole('button', { name: 'Lưu nháp', exact: true }).click(); await expect(form.locator('.iw-error')).toBeVisible();
    await form.getByRole('button', { name: 'Lưu nháp', exact: true }).click(); await expect.poll(() => keys.length).toBe(2);
    await expect(form.getByRole('button', { name: 'Lưu nháp', exact: true })).toBeEnabled();
    expect(keys[0]).toBeTruthy(); expect(keys[1]).toBe(keys[0]);
    await form.locator('#iw-round').fill('Vòng đã điều chỉnh');
    await form.getByRole('button', { name: 'Lưu nháp', exact: true }).click(); await expect(form).toHaveCount(0);
    expect(keys[2]).toBeTruthy(); expect(keys[2]).not.toBe(keys[0]);
});

test('requires reviewing the latest version before cancelling and preserves the reason through read failures', async ({ page }) => {
    let item = { ...mockRecruiterInterviews[0], version: 10, startTime: '2027-02-20T02:00:00Z', endTime: '2027-02-20T03:00:00Z' };
    let failRead = false, writes = 0;
    await page.route(`**/api/bff/recruiter/interviews/${item.id}`, route => failRead ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }) : route.fulfill({ json: item }));
    await page.route(`**/api/bff/recruiter/interviews/${item.id}/cancel`, route => {
        writes++;
        if (writes === 1) { expect(route.request().postDataJSON().version).toBe(10); item = { ...item, version: 11, startTime: '2027-02-20T04:00:00Z', endTime: '2027-02-20T05:00:00Z' }; return route.fulfill({ status: 409, json: { error: { code: 'STALE_VERSION' } } }); }
        expect(route.request().postDataJSON()).toEqual({ version: 11, reason: 'Cần đổi kế hoạch tuyển dụng' });
        return route.fulfill({ json: { ...item, status: 'cancelled', version: 12 } });
    });
    await page.goto(`/recruiter/interviews/${item.id}`); await page.getByRole('button', { name: 'Hủy lịch', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Hủy buổi phỏng vấn', exact: true });
    await dialog.getByLabel('Lý do hủy').fill('Cần đổi kế hoạch tuyển dụng');
    await dialog.getByRole('button', { name: 'Xác nhận hủy lịch', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Xác nhận hủy lịch', exact: true })).toBeDisabled();
    failRead = true; await dialog.getByRole('button', { name: 'Tải lịch mới nhất', exact: true }).click();
    await expect(dialog.getByLabel('Lý do hủy')).toHaveValue('Cần đổi kế hoạch tuyển dụng');
    await expect(dialog.getByRole('button', { name: 'Tôi đã kiểm tra lịch mới' })).toHaveCount(0);
    failRead = false; await dialog.getByRole('button', { name: 'Tải lịch mới nhất', exact: true }).click();
    await dialog.getByRole('button', { name: 'Tôi đã kiểm tra lịch mới', exact: true }).click();
    await dialog.getByRole('button', { name: 'Xác nhận hủy lịch', exact: true }).click();
    await expect(dialog).toHaveCount(0); await expect(page.locator('.iw-detail-name')).toContainText('Đã hủy'); expect(writes).toBe(2);
});

test('rescheduling recovers from a stale version without replacing entered form values', async ({ page }) => {
    let item = { ...mockRecruiterInterviews[0], version: 20, startTime: '2027-02-22T02:00:00Z', endTime: '2027-02-22T03:00:00Z' }; let writes = 0;
    await page.route(`**/api/bff/recruiter/interviews/${item.id}`, route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: item });
        writes++;
        if (writes === 1) { item = { ...item, version: 21, round: 'Vòng vừa cập nhật bởi đồng nghiệp' }; return route.fulfill({ status: 409, json: { error: { code: 'STALE_VERSION' } } }); }
        expect(route.request().postDataJSON()).toMatchObject({ version: 21, round: 'Vòng đang chỉnh sửa' });
        item = { ...item, ...route.request().postDataJSON(), version: 22 }; return route.fulfill({ json: item });
    });
    await page.goto(`/recruiter/interviews/${item.id}`); await page.getByRole('button', { name: 'Đổi lịch', exact: true }).click();
    const form = page.getByRole('dialog', { name: 'Chỉnh sửa lịch phỏng vấn', exact: true });
    await form.locator('#iw-round').fill('Vòng đang chỉnh sửa'); await form.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(form.getByRole('button', { name: 'Lưu thay đổi', exact: true })).toBeDisabled();
    await form.getByRole('button', { name: 'Tải lịch mới nhất', exact: true }).click();
    await expect(form.locator('#iw-round')).toHaveValue('Vòng đang chỉnh sửa');
    await form.getByRole('button', { name: 'Tôi đã kiểm tra lịch mới', exact: true }).click();
    await form.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click(); await expect(form).toHaveCount(0);
    await expect(page.locator('.iw-detail-identity')).toContainText('Vòng đang chỉnh sửa'); expect(writes).toBe(2);
});
