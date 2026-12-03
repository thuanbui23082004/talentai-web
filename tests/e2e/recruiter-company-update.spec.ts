import { test, expect, type Page } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';
import { settingsPngBase64 } from '@/mocks/fixtures/settings-files';

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { stopAuth = await startSubscriptionAuthServer({ displayName: 'Company profile test' }); });
test.afterAll(async () => { await stopAuth?.(); });

async function dismissToasts(page: Page) {
    const toasts = page.locator('.ui-toast');
    while (await toasts.count()) {
        const count = await toasts.count();
        await toasts.first().getByRole('button', { name: 'Đóng thông báo', exact: true }).click();
        await expect.poll(() => toasts.count()).toBeLessThan(count);
    }
}

test('company edit round trip, inline errors and image retry preserve unsaved fields', async ({ page }, info) => {
    test.setTimeout(180000);
    const registration = await page.request.post('/api/bff/auth/register', { data: { email: `company-edit-${crypto.randomUUID()}@example.test`, password: 'TalentAI123!', fullName: 'Company profile test', role: 'recruiter' } });
    expect(registration.status()).toBe(201);
    const { csrfToken } = await registration.json();
    const catalogs = await (await page.request.get('/api/bff/recruiter/company/catalogs')).json();
    const industry = catalogs.industries[0];
    const nextIndustry = catalogs.industries[1];
    const existing = await page.request.get('/api/bff/recruiter/company');
    expect([200, 404]).toContain(existing.status());
    const created = await page.request.fetch('/api/bff/recruiter/company', { method: existing.status() === 404 ? 'POST' : 'PUT', headers: { 'X-CSRF-Token': csrfToken }, data: { name: 'Company profile test', taxCode: '0123456789', description: 'Company profile update test introduction.', industryIds: [industry.id], city: catalogs.locations[0].name, companySize: 650, website: 'https://example.test' } });
    expect(created.ok()).toBe(true);
    const saves: Record<string, unknown>[] = [];
    let conflict = false;
    await page.route('**/api/bff/recruiter/company', route => {
        if (route.request().method() !== 'PUT') return route.continue();
        saves.push(route.request().postDataJSON());
        return conflict ? route.fulfill({ status: 422, json: { error: { code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'taxCode', code: 'CONFLICT' }] } } }) : route.continue();
    });
    await page.goto('/recruiter/company');
    const form = page.locator('.settings-company-main');
    await expect(page.locator('#company-size')).toHaveValue('650');
    for (const width of [1280, 1600, 1920, 375]) {
        await page.setViewportSize({ width, height: 1000 });
        const layout = await form.evaluate(element => {
            const basics = element.querySelector('.company-basics-grid')!.getBoundingClientRect();
            const editor = element.querySelector('.settings-editor')!.getBoundingClientRect();
            const fields = [...element.querySelectorAll('.company-basics-grid .settings-field')].map(field => {
                const label = field.querySelector('label')!.getBoundingClientRect();
                const control = field.querySelector('input:not([type="hidden"]), [data-slot="select-trigger"]')!.getBoundingClientRect();
                return { labelBottom: label.bottom, controlTop: control.top, controlWidth: control.width, fieldWidth: field.getBoundingClientRect().width };
            });
            return { basicsWidth: basics.width, editorWidth: editor.width, fields, fitsViewport: document.documentElement.scrollWidth <= innerWidth };
        });
        expect(layout.fitsViewport).toBe(true);
        expect(layout.editorWidth).toBeGreaterThan(layout.basicsWidth * 0.95);
        for (const field of layout.fields) {
            expect(field.controlTop).toBeGreaterThanOrEqual(field.labelBottom);
            expect(field.controlWidth).toBeGreaterThan(field.fieldWidth * 0.95);
        }
        await page.screenshot({ path: info.outputPath(`company-form-${width}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator('#company-size').fill('780');
    await page.locator('#company-website').fill('');
    await page.locator('#company-industry').click();
    await page.getByRole('option', { name: nextIndustry.name, exact: true }).click();
    await form.getByRole('button', { name: 'Cập nhật thông tin', exact: true }).click();
    await expect(page.locator('.ui-toast').filter({ hasText: 'Đã cập nhật thông tin.' }).last()).toBeVisible();
    const viewport = page.getByRole('region', { name: 'Thông báo', exact: true });
    await expect(viewport).toHaveCSS('position', 'fixed');
    await expect(viewport).toHaveCSS('right', '16px');
    await expect(viewport).toHaveCSS('bottom', '16px');
    await expect(form.locator('.settings-success')).toHaveCount(0);
    expect(saves.at(-1)).toMatchObject({ industryIds: [nextIndustry.id], companySize: 780 });
    for (const field of ['size', 'logoUrl', 'coverImageUrl', 'website']) expect(saves.at(-1)).not.toHaveProperty(field);
    await page.reload();
    await expect(page.locator('#company-size')).toHaveValue('780');
    await expect(page.locator('#company-website')).toHaveValue('');
    await expect(page.locator('#company-industry')).toContainText(nextIndustry.name);

    const png = { name: 'company.png', mimeType: 'image/png', buffer: Buffer.from(settingsPngBase64, 'base64') };
    const logoInput = page.locator('.company-profile-brand input[type=file]');
    await logoInput.setInputFiles(png);
    const logo = page.locator('.company-profile-logo img');
    await expect(logo).toBeVisible();
    await expect(page.locator('.ui-toast').filter({ hasText: 'Đã cập nhật ảnh.' }).last()).toBeVisible();
    await dismissToasts(page);
    const savedLogo = await logo.getAttribute('src');
    await page.locator('#company-address').fill('Draft address kept through upload');
    let failImage = true;
    await page.route('**/api/bff/recruiter/company/logo', route => failImage ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }) : route.continue());
    await logoInput.setInputFiles(png);
    await expect(page.locator('.ui-toast').filter({ hasText: 'Chưa thể cập nhật ảnh' }).last()).toBeVisible();
    await expect(page.locator('.company-profile-card [role=alert]')).toHaveCount(0);
    await expect(logo).toHaveAttribute('src', savedLogo!);
    await expect(page.locator('#company-address')).toHaveValue('Draft address kept through upload');
    failImage = false;
    await dismissToasts(page);
    await page.locator('.company-upload-retry').click();
    await expect(page.locator('.ui-toast').filter({ hasText: 'Đã cập nhật ảnh.' }).last()).toBeVisible();
    await dismissToasts(page);
    await expect(page.locator('.company-profile-card [role=alert]')).toHaveCount(0);
    await expect(page.locator('#company-address')).toHaveValue('Draft address kept through upload');
    await expect(page.getByRole('button', { name: 'Xóa ảnh', exact: true })).toHaveCount(0);
    await form.getByRole('button', { name: 'Cập nhật thông tin', exact: true }).click();
    await expect(page.locator('.ui-toast').filter({ hasText: 'Đã cập nhật thông tin.' }).last()).toBeVisible();
    await dismissToasts(page);
    expect(saves.at(-1)).toMatchObject({ address: 'Draft address kept through upload' });
    expect(saves.at(-1)).not.toHaveProperty('logoUrl');

    conflict = true;
    await page.locator('#company-taxCode').fill('1111111111');
    await form.getByRole('button', { name: 'Cập nhật thông tin', exact: true }).click();
    await expect(page.locator('#company-taxCode-error')).toHaveText('Mã số thuế đã được một công ty khác sử dụng.');
    await expect(page.locator('#company-taxCode')).toHaveValue('1111111111');
    await dismissToasts(page);
    conflict = false;
    await form.getByRole('button', { name: 'Hủy thay đổi', exact: true }).click();
    await expect(page.locator('#company-taxCode')).toHaveValue('0123456789');
    await expect(form.locator('[role=alert]')).toHaveCount(0);
    const saveCount = saves.length;
    await page.locator('#company-size').fill('0');
    await form.getByRole('button', { name: 'Cập nhật thông tin', exact: true }).click();
    await expect(page.locator('#company-size-error')).toBeVisible();
    expect(saves).toHaveLength(saveCount);
    await form.getByRole('button', { name: 'Hủy thay đổi', exact: true }).click();
    await page.setViewportSize({ width: 375, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('company-profile-mobile.png'), fullPage: true });
});
