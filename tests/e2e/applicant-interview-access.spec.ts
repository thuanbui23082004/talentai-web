import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import type { components } from '../../src/lib/api/generated/schema';
import example from '../../contracts/examples/job-applicants.json';
import { mockCandidateDetails } from '../../src/mocks/fixtures/candidate-details';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';
import { test, expect } from './interview-fixture';

async function setup(page: Page, status: components['schemas']['JobApplicant']['status'] = 'hired') {
    const applicant = { ...example.items[0], status };
    const completed = { ...mockRecruiterInterviews[5], applicationId: applicant.id, candidate: { ...mockRecruiterInterviews[5].candidate!, fullName: applicant.fullName! }, status: 'completed' as const, result: 'passed' as const };
    let items: components['schemas']['RecruiterInterview'][] = [completed], fail = false, reads = 0;
    let gate: Promise<void> | undefined; let release = () => {};
    await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}`, route => route.fulfill({ json: applicant }));
    await page.route(`**/api/bff/recruiter/applications/${applicant.id}`, route => route.fulfill({ json: { ...mockCandidateDetails[0], id: applicant.id, jobId: applicant.jobId, status: status === 'interview_scheduled' ? 'interview' : status, candidate: { ...mockCandidateDetails[0].candidate, fullName: applicant.fullName } } }));
    await page.route(`**/api/bff/recruiter/applications/${applicant.id}/interviews`, async route => { reads++; await gate; return fail ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }) : route.fulfill({ json: { items } }); });
    await page.route('**/api/bff/recruiter/interviews/*', route => {
        const item = items.find(item => new URL(route.request().url()).pathname.endsWith('/' + item.id));
        return item && route.request().method() === 'GET' ? route.fulfill({ json: item }) : route.fallback();
    });
    return { applicant, completed, reads: () => reads, setItems: (value: typeof items) => { items = value; }, fail: (value: boolean) => { fail = value; }, hold: () => { gate = new Promise<void>(resolve => { release = resolve; }); }, release: () => release() };
}

test('completed interviews remain accessible after hiring from both applicant detail screens', async ({ page }) => {
    const state = await setup(page);
    for (const suffix of ['?from=job', '']) {
        const before = state.reads();
        await page.goto(`/recruiter/candidates/${state.applicant.id}${suffix}`);
        const link = page.getByRole('link', { name: 'Xem lịch phỏng vấn', exact: true });
        await expect(link).toHaveAttribute('href', `/recruiter/interviews/${state.completed.id}`);
        await expect(page.getByText('Chưa có thông tin lịch phỏng vấn.', { exact: true })).toHaveCount(0);
        if (!suffix) await expect(page.locator('.interview-results')).toContainText('Đạt');
        expect(state.reads() - before).toBe(1);
        await link.click(); await expect(page).toHaveURL(new RegExp(`/recruiter/interviews/${state.completed.id}$`));
        await expect(page.locator('.iw-detail-name')).toContainText('Đã hoàn thành');
    }
});

test('multiple rounds open a chooser with upcoming appointments first and working detail links on mobile', async ({ page }) => {
    const state = await setup(page, 'interview_scheduled'); state.hold();
    const future = { ...state.completed, id: '99000000-0000-4000-8000-000000000101', round: 'Vòng 2 · Chuyên môn', startTime: '2026-12-14T03:00:00Z', endTime: '2026-12-14T04:00:00Z', status: 'scheduled' as const, result: undefined };
    state.setItems([state.completed, { ...future, id: '99000000-0000-4000-8000-000000000102', startTime: '2026-12-16T03:00:00Z', endTime: '2026-12-16T04:00:00Z' }, future]);
    await page.goto(`/recruiter/candidates/${state.applicant.id}?from=job`);
    await expect(page.getByRole('button', { name: 'Đang tải lịch phỏng vấn…', exact: true })).toBeDisabled();
    state.release(); await page.getByRole('button', { name: 'Xem lịch phỏng vấn', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Lịch phỏng vấn của ứng viên', exact: true });
    const links = dialog.locator('li a'); await expect(links).toHaveCount(3); await expect(links.first()).toHaveAttribute('href', `/recruiter/interviews/${future.id}`);
    await expect(dialog).toContainText('Kết quả: Đạt yêu cầu');
    await mkdir(resolve('artifacts/interview-workspace'), { recursive: true });
    await page.screenshot({ path: resolve('artifacts/interview-workspace/applicant-interview-rounds.png'), animations: 'disabled' });
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await links.last().click(); await expect(page).toHaveURL(new RegExp(`/recruiter/interviews/${state.completed.id}$`));
});

test('an error can retry and an empty or mismatched collection does not show a false interview link', async ({ page }) => {
    const state = await setup(page); state.fail(true);
    await page.goto(`/recruiter/candidates/${state.applicant.id}?from=job`);
    const error = page.locator('.ia-interview-access-error'); await expect(error).toContainText('Chưa tải được lịch phỏng vấn'); expect(state.reads()).toBe(1);
    state.fail(false); state.setItems([{ ...state.completed, applicationId: '99000000-0000-4000-8000-000000000999' }]);
    await error.getByRole('button', { name: 'Thử lại', exact: true }).click(); await expect(error).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Xem lịch phỏng vấn', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Xem lịch phỏng vấn', exact: true })).toHaveCount(0);
});
