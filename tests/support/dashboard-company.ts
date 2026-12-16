import { expect, type Page } from '@playwright/test';

export async function ensureDashboardCompany(page: Page, taxCode = '0123456789') {
    const { csrfToken } = await (await page.request.get('/api/bff/auth/csrf')).json();
    const catalogs = await (await page.request.get('/api/bff/recruiter/company/catalogs')).json();
    const existing = await page.request.get('/api/bff/recruiter/company');
    if (existing.status() === 404) {
        const company = await page.request.post('/api/bff/recruiter/company', {
            headers: { 'X-CSRF-Token': csrfToken }, data: { name: 'Dashboard test company', taxCode, description: 'Isolated dashboard test.', industryIds: [catalogs.industries[0].id], city: catalogs.locations[0].name },
        });
        expect(company.ok()).toBe(true);
    }
}
