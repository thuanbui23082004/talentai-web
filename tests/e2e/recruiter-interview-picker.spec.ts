import { fillScheduleDateTime, expectScheduleDateTime } from './schedule-date-time';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import type { components } from '../../src/lib/api/generated/schema';
import { test, expect } from './interview-fixture';

const jobId = '95000000-0000-4000-8000-000000000001';
const emptyJobId = '95000000-0000-4000-8000-000000000002';
const title = 'Chuyên viên Thiết kế sản phẩm';
const exportDirectory = resolve('artifacts/interview-calendar');
const applicants: components['schemas']['JobApplicant'][] = [
    { id: '96000000-0000-4000-8000-000000000001', jobId, applicantId: '97000000-0000-4000-8000-000000000001', resumeId: '98000000-0000-4000-8000-000000000001', status: 'shortlisted', version: 0, appliedAt: '2026-12-10T03:00:00Z', fullName: 'Lê Minh Anh', email: 'minhanh@example.test' },
    { id: '96000000-0000-4000-8000-000000000002', jobId, applicantId: '97000000-0000-4000-8000-000000000002', resumeId: '98000000-0000-4000-8000-000000000002', status: 'interview_scheduled', version: 0, appliedAt: '2026-12-10T03:00:00Z', fullName: 'Trần Hải Đăng', email: 'haidang@example.test' },
    { id: '96000000-0000-4000-8000-000000000003', jobId, applicantId: '97000000-0000-4000-8000-000000000003', resumeId: '98000000-0000-4000-8000-000000000003', status: 'reviewing', version: 0, appliedAt: '2026-12-10T03:00:00Z', fullName: 'Ứng viên chưa sàng lọc', email: 'reviewing@example.test' },
];
const meta = (total: number) => ({ page: 1, pageSize: 100, total, totalPages: Math.max(1, Math.ceil(total / 100)) });
async function prepare(page: Page) {
    const sample = await (await page.request.get('/api/bff/recruiter/jobs?page=1&pageSize=100')).json();
    const jobs = [
        { ...sample.items[0], id: jobId, title, stats: { byStatus: { shortlisted: 1, interview_scheduled: 1 } } },
        { ...sample.items[0], id: emptyJobId, title: 'Kỹ sư Backend', stats: undefined },
    ];
    const requestedStatuses: string[] = [];
    await page.route('**/api/bff/recruiter/jobs?*', route => route.fulfill({ json: { items: jobs, meta: meta(jobs.length) } }));
    await page.route('**/api/bff/recruiter/jobs/*/applications?*', route => {
        const url = new URL(route.request().url()); const status = url.searchParams.get('status') ?? '';
        requestedStatuses.push(status);
        const items = url.pathname.includes(emptyJobId) ? [] : applicants.filter(app => app.status === status);
        return route.fulfill({ json: { items, meta: meta(items.length) } });
    });
    await page.goto('/recruiter/interviews?date=2027-01-15');
    await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
    return { form: page.locator('.iw-form-dialog'), requestedStatuses };
}

test('card pickers preserve form values, support search and keyboard, and reset applicants on job change', async ({ page }) => {
    const { form, requestedStatuses } = await prepare(page);
    await expect(form.locator('#iw-applicant')).toBeDisabled();
    await expect(form.locator('#iw-applicant')).toContainText('Chọn vị trí tuyển dụng trước');
    await form.locator('#iw-round').fill('Vòng chuyên môn');
    await fillScheduleDateTime(form, 'start', '2027-01-15T14:00');
    await fillScheduleDateTime(form, 'end', '2027-01-15T15:30');
    await form.locator('#iw-meeting').fill('https://meet.google.com/picker-test');
    await form.locator('#iw-message').fill('Mang theo portfolio.');
    await form.locator('#iw-job').click();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(form.locator('.iw-form-footer')).toHaveCount(0);
    const search = form.getByRole('textbox', { name: 'Tìm vị trí', exact: true });
    await expect(search).toBeFocused();
    await search.fill('khong-tim-thay');
    await expect(form.getByText('Không tìm thấy vị trí phù hợp', { exact: true })).toBeVisible();
    await form.getByRole('button', { name: 'Xóa tìm kiếm', exact: true }).click();
    await search.fill('thiet ke'); await expect(form.locator('.iw-picker-row')).toHaveCount(1);
    await search.press('ArrowDown'); await expect(form.locator('.iw-picker-row')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(form.locator('#iw-job')).toContainText(title);
    await expect(form.locator('#iw-job')).toBeFocused();
    await form.locator('#iw-applicant').click();
    await expect(form.getByRole('heading', { name: 'Chọn ứng viên', exact: true })).toBeVisible();
    await expect(form.locator('>div:first-child')).toContainText(title);
    await expect(form.locator('.iw-picker-row')).toHaveCount(2);
    await expect(form).not.toContainText('Ứng viên chưa sàng lọc');
    const candidateSearch = form.getByRole('textbox', { name: 'Tìm ứng viên', exact: true });
    await candidateSearch.fill('HAIDANG@'); await expect(form.locator('.iw-picker-row')).toHaveCount(1);
    await form.locator('.iw-picker-row').click();
    await expect(form.locator('#iw-applicant')).toContainText('Trần Hải Đăng');
    await form.locator('#iw-applicant').click();
    await expect(form.locator('.iw-picker-row[aria-pressed=true]')).toContainText('Trần Hải Đăng');
    await form.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(form.locator('#iw-applicant')).toContainText('Trần Hải Đăng');
    await expect(form.locator('#iw-round')).toHaveValue('Vòng chuyên môn');
    await expect(form.locator('#iw-message')).toHaveValue('Mang theo portfolio.');
    await form.locator('#iw-job').click();
    await expect(form.locator('.iw-picker-row[aria-pressed=true]')).toContainText('2 ứng viên đủ điều kiện đặt lịch');
    await expect(form.locator('.iw-picker-row').nth(1)).not.toContainText('ứng viên đủ điều kiện');
    await form.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(form.locator('#iw-applicant')).toContainText('Trần Hải Đăng');
    await form.locator('#iw-job').click(); await form.locator('.iw-picker-row').filter({ hasText: 'Kỹ sư Backend' }).click();
    await expect(form.locator('#iw-applicant')).toContainText('Chưa có ứng viên đã qua sàng lọc cho vị trí này');
    await expect(form.locator('#iw-applicant')).toBeDisabled();
    await expectScheduleDateTime(form, 'start', '2027-01-15T14:00');
    await expectScheduleDateTime(form, 'end', '2027-01-15T15:30');
    await expect(form.locator('#iw-meeting')).toHaveValue('https://meet.google.com/picker-test');
    await form.locator('#iw-job').click(); await form.locator('.iw-picker-row').filter({ hasText: title }).click();
    await expect(form.locator('#iw-applicant')).toContainText('Chọn ứng viên');
    await expect(form.locator('#iw-applicant')).not.toContainText('Trần Hải Đăng');
    expect(new Set(requestedStatuses)).toEqual(new Set(['shortlisted', 'interview_scheduled']));
});

test('picker errors can be retried and loading and empty states stay inside the modal', async ({ page }) => {
    const { form } = await prepare(page);
    // Override cached jobs before mounting a fresh page so the initial request fails.
    await page.route('**/api/bff/recruiter/jobs?*', route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'private error' } } }));
    await page.reload(); await page.locator('.iw-page-heading').getByRole('button', { name: 'Đặt lịch', exact: true }).click();
    await form.locator('#iw-job').click();
    await expect(form.getByRole('alert')).toBeVisible(); await expect(form).not.toContainText('private error');
    await page.unroute('**/api/bff/recruiter/jobs?*');
    let release: () => void = () => {};
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/bff/recruiter/jobs?*', async route => { await pending; await route.fulfill({ json: { items: [], meta: meta(0) } }); });
    await form.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await expect(form.getByRole('status')).toContainText('Đang tải vị trí');
    release();
    await expect(form.getByText('Chưa có vị trí tuyển dụng', { exact: true })).toBeVisible();
    await form.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expectScheduleDateTime(form, 'start', '2027-01-15T09:00');
});

test('applicant loading and retry preserve the selected position', async ({ page }) => {
    const { form } = await prepare(page);
    let release: () => void = () => {};
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/bff/recruiter/jobs/*/applications?*', async route => { await pending; await route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'private error' } } }); });
    await form.locator('#iw-job').click(); await form.locator('.iw-picker-row').filter({ hasText: title }).click();
    await form.locator('#iw-applicant').click();
    await expect(form.getByRole('status')).toContainText('Đang tải ứng viên');
    release(); await expect(form.getByRole('alert')).toBeVisible();
    await page.unroute('**/api/bff/recruiter/jobs/*/applications?*');
    await page.route('**/api/bff/recruiter/jobs/*/applications?*', route => {
        const status = new URL(route.request().url()).searchParams.get('status');
        const items = applicants.filter(app => app.status === status);
        return route.fulfill({ json: { items, meta: meta(items.length) } });
    });
    await form.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await expect(form.locator('.iw-picker-row')).toHaveCount(2);
    await form.getByRole('textbox', { name: 'Tìm ứng viên', exact: true }).fill('khong-khop');
    await expect(form.getByText('Không tìm thấy ứng viên phù hợp', { exact: true })).toBeVisible();
    await form.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(form.locator('#iw-job')).toContainText(title);
});

test('exports the booking cards and picker screens on desktop and mobile without page overflow', async ({ page }) => {
    await mkdir(exportDirectory, { recursive: true });
    for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 960 });
        const { form } = await prepare(page);
        await form.locator('#iw-job').click();
        await expect(form.locator('.iw-picker-row')).toHaveCount(2);
        await form.screenshot({ path: resolve(exportDirectory, `booking-jobs-${width}.png`), animations: 'disabled' });
        await form.locator('.iw-picker-row').filter({ hasText: title }).click();
        await form.locator('#iw-applicant').click();
        await expect(form.locator('.iw-picker-row')).toHaveCount(2);
        await form.screenshot({ path: resolve(exportDirectory, `booking-applicants-${width}.png`), animations: 'disabled' });
        await form.locator('.iw-picker-row').first().click();
        await form.screenshot({ path: resolve(exportDirectory, `booking-selected-${width}.png`), animations: 'disabled' });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(await form.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
        await page.keyboard.press('Escape');
    }
});
