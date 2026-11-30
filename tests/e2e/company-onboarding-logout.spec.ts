import { expect, test } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';

test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== '1', 'Requires the isolated auth upstream.');
test.setTimeout(120000);

let closeAuthServer: (() => Promise<void>) | undefined;
test.beforeAll(async () => { closeAuthServer = await startSubscriptionAuthServer(); });
test.afterAll(async () => { await closeAuthServer?.(); });

for (const width of [1280, 375]) {
    test(`logs out from unfinished onboarding at ${width}px and retains the session on failure`, async ({ page, context }, info) => {
        const registration = await page.request.post('/api/bff/auth/register', {
            data: { fullName: 'Nhà tuyển dụng kiểm thử', email: `onboarding-logout-${crypto.randomUUID()}@example.com`, password: 'TalentAI123!', role: 'recruiter', acceptedPrivacyPolicy: true },
        });
        expect(registration.status()).toBe(201);
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/recruiter/onboarding');
        await expect(page.getByRole('heading', { name: 'Hoàn thiện hồ sơ doanh nghiệp' })).toBeVisible();
        await expect(page.locator('input[name="name"]')).toBeVisible();
        const logout = page.getByRole('button', { name: 'Đăng xuất', exact: true });
        await expect(logout).toBeVisible();
        await expect(page.getByRole('link', { name: 'Cần hỗ trợ?' })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.screenshot({ path: info.outputPath(`onboarding-logout-${width}.png`) });

        await page.route('**/api/bff/auth/logout', route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'private diagnostic' } } }));
        await logout.click();
        await expect(page.locator('.co-header-logout').getByRole('alert')).toContainText('Chưa thể đăng xuất. Vui lòng thử lại.');
        expect((await context.cookies()).some(cookie => cookie.name === 'refresh_token')).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await expect(page).toHaveURL(/\/recruiter\/onboarding$/);

        await page.unroute('**/api/bff/auth/logout');
        await logout.click();
        await expect(page).toHaveURL(/\/login(?:\?|$)/);
        expect((await context.cookies()).filter(cookie => ['access_token', 'refresh_token'].includes(cookie.name))).toHaveLength(0);
        await page.goto('/recruiter/onboarding');
        await expect(page).toHaveURL(/\/login(?:\?|$)/);
    });
}
