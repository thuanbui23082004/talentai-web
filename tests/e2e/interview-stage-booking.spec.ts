import { fillScheduleDateTime } from './schedule-date-time';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Page, Locator } from '@playwright/test';
import type { components } from '../../src/lib/api/generated/schema';
import example from '../../contracts/examples/job-applicants.json';
import { mockJobs } from '../../src/mocks/fixtures/recruiter-jobs';
import { mockCandidateDetails } from '../../src/mocks/fixtures/candidate-details';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';
import { test, expect } from './interview-fixture';

async function setup(page: Page) {
    let applicant: components['schemas']['JobApplicant'] = { ...example.items[0], jobId: mockJobs[0].id, jobTitle: 'Frontend Developer', fullName: 'Nguyễn Minh Anh', email: 'minhanh@example.test', status: 'shortlisted', version: 2 };
    const original = { ...applicant };
    let fail = false, lag = 0, hold = false;
    let release = () => {};
    let pending = Promise.resolve();
    const writes: components['schemas']['RecruiterInterviewCreateRequest'][] = [];
    const statusWrites: unknown[] = [];
    await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}`, route => {
        const row = lag > 0 ? (lag--, original) : applicant;
        return route.fulfill({ json: row });
    });
    await page.route(`**/api/bff/recruiter/applications/${applicant.id}/interviews`, route => route.fulfill({ json: { items: [] } }));
    await page.route(`**/api/bff/recruiter/applications/${applicant.id}`, route => route.fulfill({ json: { ...mockCandidateDetails[0], id: applicant.id, jobId: applicant.jobId, status: applicant.status === 'interview_scheduled' ? 'interview' : 'reviewing', candidate: { ...mockCandidateDetails[0].candidate, fullName: applicant.fullName } } }));
    await page.route('**/api/bff/recruiter/jobs?*', route => route.fulfill({ json: { items: [{ ...mockJobs[0], title: applicant.jobTitle }], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }));
    await page.route(`**/api/bff/recruiter/jobs/${applicant.jobId}/applications?*`, route => route.fulfill({ json: { items: [applicant], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }));
    await page.route('**/api/bff/recruiter/**/status', route => { if (route.request().method() !== 'PATCH') return route.fallback(); statusWrites.push(route.request().postDataJSON()); return route.fulfill({ status: 500 }); });
    await page.route('**/api/bff/recruiter/interviews', async route => {
        if (route.request().method() !== 'POST') return route.fallback();
        const input = route.request().postDataJSON(); writes.push(input);
        if (hold) await pending;
        if (fail) return route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } });
        if (input.sendInvitation) { applicant = { ...applicant, status: 'interview_scheduled', version: applicant.version + 1 }; lag = 1; }
        return route.fulfill({ status: 201, json: { ...mockRecruiterInterviews[0], ...input, id: `99000000-0000-4000-8000-${String(writes.length).padStart(12, '0')}`, applicationId: applicant.id, jobId: applicant.jobId, jobTitle: applicant.jobTitle, candidate: { id: applicant.applicantId, fullName: applicant.fullName }, invitationStatus: input.sendInvitation ? 'pending' : 'draft', invitationRevision: input.sendInvitation ? 1 : 0, version: 0 } });
    });
    return { original, writes, statusWrites, current: () => applicant, fail: () => { fail = true; }, hold: () => { hold = true; pending = new Promise<void>(resolve => { release = resolve; }); }, release: () => release() };
}

async function fillBooking(form: Locator) {
    await form.locator('#iw-round').fill('Vòng 1 · Trao đổi chuyên môn');
    await fillScheduleDateTime(form, 'start', '2027-02-25T10:00');
    await fillScheduleDateTime(form, 'end', '2027-02-25T11:00');
    await form.locator('#iw-meeting').fill('https://meet.google.com/talentai-booking');
}

async function openFromStatus(page: Page) {
    await page.getByRole('combobox', { name: 'Chuyển trạng thái hồ sơ', exact: true }).click();
    await page.getByRole('option', { name: 'Đã lên lịch phỏng vấn', exact: true }).click();
    const form = page.locator('.iw-form-dialog'); await expect(form).toBeVisible(); return form;
}

test('detail opens a fixed booking and changes stage only after a successful invitation response', async ({ page }) => {
    const state = await setup(page); state.hold();
    await page.goto(`/recruiter/candidates/${state.original.id}?from=job`);
    const form = await openFromStatus(page);
    await expect(form).toContainText(state.original.fullName!); await expect(form).toContainText('Frontend Developer');
    await expect(form.locator('#iw-job')).toHaveCount(0); await expect(form.locator('#iw-applicant')).toHaveCount(0);
    await expect(page.locator('.candidate-current-round')).toContainText('Ứng viên phù hợp');
    expect(state.statusWrites).toHaveLength(0); expect(state.writes).toHaveLength(0);
    await fillBooking(form);
    await form.locator('#iw-message').fill('Vui lòng chuẩn bị CV.');
    await mkdir(resolve('artifacts/interview-workspace'), { recursive: true });
    await page.screenshot({ path: resolve('artifacts/interview-workspace/book-from-applicant.png'), animations: 'disabled' });
    await form.getByRole('button', { name: 'Gửi lời mời', exact: true }).click();
    expect(state.writes).toHaveLength(0);
    await expect(form.getByText('Vui lòng chuẩn bị CV.', { exact: true })).toBeVisible();
    await form.getByRole('button', { name: 'Xác nhận gửi lời mời', exact: true }).click();
    await expect.poll(() => state.writes.length).toBe(1);
    await expect(page.locator('.candidate-current-round')).toContainText('Ứng viên phù hợp');
    state.release(); await expect(form).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Xem lịch phỏng vấn', exact: true })).toHaveAttribute('href', /99000000-0000-4000-8000-000000000001$/);
    await expect(page.locator('.candidate-current-round')).toContainText('Đã lên lịch phỏng vấn');
    expect(state.writes[0]).toMatchObject({ message: 'Vui lòng chuẩn bị CV.', applicationId: state.original.id, sendInvitation: true, startTime: '2027-02-25T03:00:00.000Z' });
    expect(state.statusWrites).toHaveLength(0);
});

test('cancel, draft and create failure retain the application stage and entered booking fields', async ({ page }) => {
    const state = await setup(page);
    await page.goto(`/recruiter/candidates/${state.original.id}?from=job`);
    let form = await openFromStatus(page);
    await form.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click(); await expect(form).toHaveCount(0);
    expect(state.writes).toHaveLength(0);
    form = await openFromStatus(page); await fillBooking(form);
    await form.getByRole('button', { name: 'Lưu nháp', exact: true }).click(); await expect(form).toHaveCount(0);
    expect(state.writes[0].sendInvitation).toBe(false);
    await expect(page.locator('.candidate-current-round')).toContainText('Ứng viên phù hợp');
    state.fail(); form = await openFromStatus(page); await fillBooking(form);
    await form.getByRole('button', { name: 'Gửi lời mời', exact: true }).click();
    await form.getByRole('button', { name: 'Xác nhận gửi lời mời', exact: true }).click();
    await expect(form.getByRole('alert')).toBeVisible(); await expect(form).toBeVisible();
    await expect(page.locator('.candidate-current-round')).toContainText('Ứng viên phù hợp');
    await form.getByRole('button', { name: 'Kiểm tra lại', exact: true }).click();
    await expect(form.locator('#iw-round')).toHaveValue('Vòng 1 · Trao đổi chuyên môn');
    expect(state.current().status).toBe('shortlisted'); expect(state.statusWrites).toHaveLength(0);
});

test('both board menu and dragging open booking without moving the card before creation', async ({ page }) => {
    const state = await setup(page); await page.setViewportSize({ width: 1800, height: 1000 });
    await page.goto(`/recruiter/candidates/pipeline?jobId=${state.original.jobId}`);
    const card = page.locator(`.pipeline-card[data-application-id="${state.original.id}"]`);
    await card.getByRole('combobox', { name: `Chuyển trạng thái của ${state.original.fullName}`, exact: true }).click();
    await page.getByRole('option', { name: 'Đã lên lịch phỏng vấn', exact: true }).click();
    const form = page.locator('.iw-form-dialog'); await expect(form).toBeVisible();
    await expect(page.locator('[data-stage="shortlisted"]').locator(card)).toBeVisible();
    await form.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click(); await expect(form).toHaveCount(0);
    const grip = await card.getByRole('button', { name: `Kéo thẻ của ${state.original.fullName}`, exact: true }).boundingBox();
    const target = await page.locator('[data-stage="interview_scheduled"] .pipeline-column-heading').boundingBox();
    await page.mouse.move(grip!.x + 10, grip!.y + 10); await page.mouse.down();
    await page.mouse.move(target!.x + 40, target!.y + 15, { steps: 20 }); await page.mouse.up();
    await expect(form).toBeVisible(); await expect(page.locator('[data-stage="shortlisted"]').locator(card)).toBeVisible();
    expect(state.writes).toHaveLength(0); expect(state.statusWrites).toHaveLength(0);
    await fillBooking(form); await form.getByRole('button', { name: 'Gửi lời mời', exact: true }).click();
    await form.getByRole('button', { name: 'Xác nhận gửi lời mời', exact: true }).click(); await expect(form).toHaveCount(0);
    await expect(page.locator('[data-stage="interview_scheduled"]').locator(card)).toBeVisible();
    expect(state.statusWrites).toHaveLength(0);
});

test('the legacy detail status and scheduling shortcut also use the canonical booking dialog', async ({ page }) => {
    const state = await setup(page);
    await page.goto(`/recruiter/candidates/${state.original.id}`);
    await page.getByRole('button', { name: 'Cập nhật trạng thái', exact: true }).click();
    await page.getByRole('combobox', { name: 'Trạng thái', exact: true }).click();
    await page.getByRole('option', { name: 'Đang phỏng vấn', exact: true }).click();
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    const form = page.locator('.iw-form-dialog'); await expect(form).toBeVisible();
    await expect(form).toContainText(state.original.fullName!); expect(state.statusWrites).toHaveLength(0);
    await form.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click(); await expect(form).toHaveCount(0);
    await page.getByRole('button', { name: 'Lên lịch phỏng vấn', exact: true }).click(); await expect(form).toBeVisible();
    await expect(form.locator('#iw-round')).toBeVisible(); expect(state.writes).toHaveLength(0);
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const footer = await form.locator('.iw-form-footer').boundingBox(); expect(footer!.y + footer!.height).toBeLessThanOrEqual(812);
});
