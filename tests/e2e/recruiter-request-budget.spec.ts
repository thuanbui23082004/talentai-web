import { test, expect } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

let stopAuth: (() => Promise<void>) | undefined;
let profileReads = 0;
const authOptions: { role: 'RECRUITER' | 'CANDIDATE'; onProfileRead: () => void } = { role: 'RECRUITER', onProfileRead: () => { profileReads++; } };
test.beforeAll(async () => { stopAuth = await startSubscriptionAuthServer(authOptions); });
test.afterAll(async () => { await stopAuth?.(); });

test('deduplicates render auth, rechecks later requests and loads one counts query across filters', async ({ page }) => {
    test.setTimeout(180000);
    const signup = await page.request.post('/api/bff/auth/register', { data: { email: `request-budget-${crypto.randomUUID()}@example.test`, password: 'TalentAI123!', fullName: 'Request budget test', role: 'recruiter' } });
    expect(signup.status()).toBe(201);
    const { csrfToken } = await signup.json();
    const catalogsResponse = await page.request.get('/api/bff/recruiter/company/catalogs');
    expect(catalogsResponse.status()).toBe(200);
    const catalogs = await catalogsResponse.json();
    const existing = await page.request.get('/api/bff/recruiter/company');
    expect([200, 404]).toContain(existing.status());
    const initialized = await page.request.fetch('/api/bff/recruiter/company', { method: existing.status() === 404 ? 'POST' : 'PUT', headers: { 'X-CSRF-Token': csrfToken }, data: { name: 'Request budget test', taxCode: '0123456789', description: 'Isolated request budget test company.', industryIds: [catalogs.industries[0].id], city: catalogs.locations[0].name } });
    expect(initialized.ok()).toBe(true);

    // Warm the dev route before measuring; compilation is outside the request budget.
    expect((await page.request.get('/recruiter/jobs')).status()).toBe(200);
    profileReads = 0;
    expect((await page.request.get('/recruiter/jobs')).status()).toBe(200);
    expect(profileReads).toBeGreaterThanOrEqual(1);
    expect(profileReads).toBeLessThanOrEqual(2); // proxy + one verification shared by the render guards

    authOptions.role = 'CANDIDATE';
    const changedRole = await page.request.get('/recruiter/jobs', { maxRedirects: 0 });
    expect(changedRole.status()).toBe(307);
    expect(changedRole.headers().location).toContain('/candidate/dashboard');
    authOptions.role = 'RECRUITER';

    let countsRequests = 0;
    let oldCountQueries = 0;
    page.on('request', request => {
        const url = new URL(request.url());
        if (url.pathname === '/api/bff/recruiter/jobs/counts') countsRequests++;
        if (url.pathname === '/api/bff/recruiter/jobs' && url.searchParams.get('pageSize') === '1') oldCountQueries++;
    });
    await page.goto('/recruiter/jobs');
    await expect(page.locator('.jobs-management-stats')).toHaveAttribute('aria-busy', 'false');
    expect(countsRequests).toBe(1);
    expect(oldCountQueries).toBe(0);
    const filtered = page.waitForResponse(response => { const url = new URL(response.url()); return url.pathname === '/api/bff/recruiter/jobs' && url.searchParams.get('status') === 'ACTIVE'; });
    await page.locator('.recruiter-job-filter-options').getByRole('button', { name: /^Đang tuyển/ }).click();
    expect((await filtered).status()).toBe(200);
    expect(countsRequests).toBe(1);
    expect(oldCountQueries).toBe(0);
});
