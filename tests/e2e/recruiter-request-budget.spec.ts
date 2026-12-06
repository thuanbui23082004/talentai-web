import { test, expect } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

let stopAuth: (() => Promise<void>) | undefined;
let profileReads = 0;
let rateLimitAfter = Infinity;
const authOptions: { role: 'RECRUITER' | 'CANDIDATE'; onProfileRead: () => void; profileStatus: () => 200 | 429; retryAfter: number } = {
    role: 'RECRUITER', onProfileRead: () => { profileReads++; }, profileStatus: () => profileReads > rateLimitAfter ? 429 : 200, retryAfter: 2,
};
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
    expect(profileReads).toBe(1); // One verification shared by render guards; proxy does not call /auth/me.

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

test('recovers when the server guard is rate limited without trusting the access cookie', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    expect((await page.request.post('/api/bff/auth/register', { data: { email: 'render-rate-limit@example.test', password: 'TalentAI123!', fullName: 'Render rate limit', role: 'recruiter' } })).status()).toBe(201);
    profileReads = 0;
    rateLimitAfter = 0;
    try {
        await page.goto('/recruiter/jobs?status=ACTIVE&page=2');
        await expect(page.getByRole('heading', { name: 'Vui lòng chờ một chút' })).toBeVisible();
        const target = new URL(page.url());
        expect(target.pathname).toBe('/session-unavailable');
        expect(target.searchParams.get('next')).toBe('/recruiter/jobs?status=ACTIVE&page=2');
        expect((await page.context().cookies()).some(cookie => cookie.name === 'refresh_token')).toBe(true);
        expect(errors).toEqual([]);
        await expect(page.getByRole('heading', { name: 'Quản lý tin đăng', exact: true })).toHaveCount(0);
    } finally { rateLimitAfter = Infinity; }
});

test('rejects a forged access cookie at the server guard and BFF', async ({ page }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'forged-access', domain: '127.0.0.1', path: '/' }]);
    const response = await page.request.get('/recruiter/jobs', { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toContain('/login');
    expect((await page.request.get('/api/bff/recruiter/jobs')).status()).toBe(401);
});

test('restores a missing access cookie before rendering and verifies the restored session once', async ({ page }) => {
    expect((await page.request.post('/api/bff/auth/register', { data: { email: 'missing-access@example.test', password: 'TalentAI123!', fullName: 'Missing access', role: 'recruiter' } })).status()).toBe(201);
    await page.context().clearCookies({ name: 'access_token' });
    profileReads = 0;
    const response = await page.request.get('/recruiter/jobs', { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(profileReads).toBe(1);
    const cookies = await page.context().cookies();
    expect(cookies.some(cookie => cookie.name === 'access_token' && cookie.httpOnly)).toBe(true);
    expect(cookies.some(cookie => cookie.name === 'refresh_token' && cookie.httpOnly)).toBe(true);
});
