import { test, expect } from './interview-fixture';
import applicantExample from '../../contracts/examples/job-applicant-detail.json';
import { mockEditableJob } from '../../src/mocks/fixtures/editable-job';
import { pdfCv } from '../support/cv-files';

test('CV modal shows loading while downloading and opens the preview when ready', async ({ page }, info) => {
    const applicant = { ...applicantExample, jobId: mockEditableJob.id, resumeFileName: 'tb.pdf', resumeContentType: 'application/pdf' };
    await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}`, route => route.fulfill({ json: applicant }));
    await page.route(`**/api/bff/recruiter/jobs/${applicant.jobId}`, route => route.fulfill({ json: mockEditableJob }));
    await page.route(`**/api/bff/recruiter/applications/${applicant.id}/interviews`, route => route.fulfill({ json: { items: [] } }));
    let release = () => {};
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}/cv`, async route => {
        await pending;
        await route.fulfill({ contentType: 'application/pdf', body: pdfCv() });
    });
    await page.goto(`/recruiter/candidates/${applicant.id}?from=job`);
    await page.getByRole('button', { name: 'Xem CV', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'CV ứng viên', exact: true });
    const loading = dialog.getByRole('status', { name: 'Đang tải CV…', exact: true });
    try {
        for (const width of [1440, 375]) {
            await page.setViewportSize({ width, height: 900 });
            await expect(loading).toBeVisible();
            await expect(loading).toContainText('Vui lòng chờ');
            await expect(loading.locator('.talent-loading-mascot')).toBeVisible();
            expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
            await page.screenshot({ path: info.outputPath(`cv-loading-${width}.png`), animations: 'disabled' });
        }
    } finally { release(); }
    const frame = dialog.locator('iframe');
    await expect(frame).toHaveAttribute('src', /^blob:/);
    await expect(dialog.getByRole('link', { name: 'Tải CV', exact: true })).toBeVisible();
    await expect(loading).toHaveCount(0);
    await expect(frame).toHaveCSS('opacity', '1');
    expect((await frame.boundingBox())!.height).toBeGreaterThan(630);
    await dialog.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click();
    await expect(dialog).toBeHidden();
});

test('CV loading changes to an error and retry restores the preview', async ({ page }) => {
    const applicant = { ...applicantExample, jobId: mockEditableJob.id, resumeFileName: 'tb.pdf', resumeContentType: 'application/pdf' };
    await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}`, route => route.fulfill({ json: applicant }));
    await page.route(`**/api/bff/recruiter/jobs/${applicant.jobId}`, route => route.fulfill({ json: mockEditableJob }));
    await page.route(`**/api/bff/recruiter/applications/${applicant.id}/interviews`, route => route.fulfill({ json: { items: [] } }));
    let fail = true;
    await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}/cv`, route => fail ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }) : route.fulfill({ contentType: 'application/pdf', body: pdfCv() }));
    await page.goto(`/recruiter/candidates/${applicant.id}?from=job`);
    await page.getByRole('button', { name: 'Xem CV', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'CV ứng viên', exact: true });
    await expect(dialog.getByRole('alert')).toContainText('Không thể tải CV');
    await expect(dialog.getByRole('status', { name: 'Đang tải CV…', exact: true })).toHaveCount(0);
    fail = false;
    await dialog.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await expect(dialog.locator('iframe')).toHaveCSS('opacity', '1');
    await expect(dialog.getByRole('status', { name: 'Đang tải CV…', exact: true })).toHaveCount(0);
});
