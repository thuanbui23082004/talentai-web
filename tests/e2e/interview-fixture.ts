import { test as base, expect, type Page } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';
export const test = base.extend<{ interviewLogin: void }, { interviewAuth: void }>({
    interviewAuth: [async ({ browserName }, runTests) => {
        void browserName;
        const stop = await startSubscriptionAuthServer({ role: 'RECRUITER', userId: '00000000-0000-4000-8000-000000000101', displayName: 'Minh An' });
        try { await runTests(); } finally { await stop(); }
    }, { scope: 'worker', auto: true }],
    interviewLogin: [async ({ page, interviewAuth }, use) => {
        void interviewAuth;
        await page.clock.setFixedTime(new Date('2026-12-12T03:00:00Z'));
        const response = await page.request.post('/api/bff/auth/login', { data: { email: 'recruiter@example.test', password: 'TalentAI2026!', role: 'recruiter' } });
        expect(response.ok()).toBe(true); await use();
    }, { auto: true }],
});
export { expect };
export async function selectScheduleFilter(page: Page, label: 'Trạng thái' | 'Vị trí tuyển dụng', option: string) {
    await page.getByRole('combobox', { name: label, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
}
