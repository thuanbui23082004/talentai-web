import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect } from './interview-fixture';
import { mockJobs } from '../../src/mocks/fixtures/recruiter-jobs';
import type { components } from '../../src/lib/api/generated/schema';
import { postingStatuses } from '../../src/lib/jobs/recruiter-filters';

const directory = resolve('artifacts/recruiter-job-cards');
const logo = '/job-card-preview-logo.svg';
const items: components['schemas']['RecruiterJob'][] = [
    { ...mockJobs[0], title: 'Chuyên viên Kế toán tổng hợp', status: 'open', posting: undefined, company: { ...mockJobs[0].company, logoUrl: logo }, location: { city: 'Hà Nội' }, salary: { min: 15000000, max: 22000000, negotiable: false, currency: 'VND', period: 'month' }, updatedAt: '2026-12-12T01:00:00Z' },
    { ...mockJobs[1], title: 'Kỹ sư Frontend (React/Next.js) – Nền tảng quản lý tuyển dụng và trải nghiệm ứng viên', status: 'open', posting: undefined, company: { ...mockJobs[1].company, logoUrl: logo }, location: { address: 'Đường Duy Tân', city: 'Hà Nội' }, salary: { negotiable: true, currency: 'VND', period: 'month' }, updatedAt: '2026-12-12T01:00:00Z' },
    { ...mockJobs[2], title: 'Chuyên viên Chăm sóc khách hàng', status: 'paused', posting: undefined, location: { city: 'Đà Nẵng' }, updatedAt: undefined },
];

async function present(page: Page) {
    await page.route('**/job-card-preview-logo.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52"><rect width="52" height="52" fill="white"/><path d="M9 32V20l8-5 9 5 9-5 8 5v12l-8 5-9-5-9 5z" fill="#314c7b"/><path d="m17 15 9 5 9-5" fill="none" stroke="#8baccb" stroke-width="3"/></svg>' }));
    await page.route('**/api/bff/recruiter/jobs?*', route => {
        const status = new URL(route.request().url()).searchParams.get('status');
        const visible = status === 'ACTIVE' ? items.filter(item => item.status === 'open') : status === 'PAUSED' ? items.filter(item => item.status === 'paused') : items;
        return route.fulfill({ json: { items: visible, meta: { page: 1, pageSize: 8, totalItems: visible.length, totalPages: 1 } } });
    });
    await page.route('**/api/bff/recruiter/jobs/counts', route => route.fulfill({ json: { total: 3, byStatus: Object.fromEntries(postingStatuses.map(status => [status, status === 'ACTIVE' ? 2 : status === 'PAUSED' ? 1 : 0])) } }));
    for (const item of items) await page.route(`**/api/bff/recruiter/jobs/${item.id}`, route => route.fulfill({ json: item }));
}

test('compact job cards keep real data, natural heights and a single keyboard-accessible destination', async ({ page }) => {
    await present(page); await page.setViewportSize({ width: 1440, height: 1000 }); await page.goto('/recruiter/jobs');
    const cards = page.locator('.recruiter-job-card-link'); await expect(cards).toHaveCount(3);
    const first = cards.first(), long = cards.nth(1);
    await expect(first.getByRole('heading')).toHaveText(items[0].title); await expect(first.locator('.recruiter-job-card-company')).toHaveText(items[0].company.name);
    await expect(first.locator('.recruiter-job-card-status')).toHaveText('Đang tuyển'); await expect(cards.nth(2).locator('.recruiter-job-card-status')).toHaveText('Tạm dừng');
    await expect(long.locator('.recruiter-job-card-meta')).toContainText('Đường Duy Tân, Hà Nội');
    await expect(first.locator('.recruiter-job-card-footer')).toContainText('Cập nhật');
    await expect(cards.nth(2).locator('.recruiter-job-card-footer small')).toHaveCount(0);
    await expect(first.locator('button, a')).toHaveCount(0); await expect(first.locator('.recruiter-job-card-logo img')).toHaveAttribute('src', /\/job-card-preview-logo\.svg$/);
    await expect(first).toHaveCSS('padding', '16px'); await expect(first).toHaveCSS('border-radius', '12px');
    await expect(first.getByRole('heading')).toHaveCSS('font-size', '16px'); await expect(first.locator('.recruiter-job-card-company')).toHaveCSS('font-size', '13px');
    await expect(first.locator('.recruiter-job-card-meta')).toHaveCSS('font-size', '13px');
    await expect(first.locator('.recruiter-job-card-footer small')).toHaveCSS('font-size', '12px');
    expect((await first.locator('.recruiter-job-card-logo').boundingBox())!.y).toBeCloseTo((await first.getByRole('heading').boundingBox())!.y, 0);
    expect((await first.boundingBox())!.height).toBeLessThan((await long.boundingBox())!.height);
    await first.hover(); await expect(first).toHaveCSS('box-shadow', 'none');
    await first.focus(); await expect(first).toBeFocused(); await expect(first).toHaveCSS('outline-width', '2px');
    await page.getByRole('heading', { name: 'Quản lý tin đăng', exact: true }).click();
    await mkdir(directory, { recursive: true });
    await page.locator('.job-card-grid').screenshot({ path: resolve(directory, 'desktop-grid.png') });
    await page.getByRole('button', { name: 'Dạng danh sách', exact: true }).click();
    await expect(page.locator('.job-card-grid')).toHaveClass(/list-view/);
    await page.locator('.job-card-grid').screenshot({ path: resolve(directory, 'desktop-list.png') });
    await first.focus(); await page.keyboard.press('Enter'); await expect(page).toHaveURL(new RegExp(`/recruiter/jobs/${items[0].id}$`));
    await expect(page.getByRole('heading', { name: items[0].title, exact: true })).toBeVisible();
});

test('long titles and locations wrap on mobile and failed logos retain a company fallback', async ({ page }) => {
    await present(page); await page.setViewportSize({ width: 375, height: 1000 }); await page.goto('/recruiter/jobs');
    const cards = page.locator('.recruiter-job-card-link'); await expect(cards).toHaveCount(3);
    for (const width of [375, 768, 1280]) {
        await page.setViewportSize({ width, height: 1000 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(cards.nth(1).getByRole('heading')).toHaveText(items[1].title);
        expect(await cards.nth(1).getByRole('heading').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 375, height: 1000 });
    await expect(cards.first()).toHaveCSS('padding', '14px'); await expect(cards.first().locator('.recruiter-job-card-logo')).toHaveCSS('width', '48px');
    await mkdir(directory, { recursive: true }); await page.locator('.job-card-grid').screenshot({ path: resolve(directory, 'mobile-list.png') });
    await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click(); await expect(cards).toHaveCount(1); await expect(cards.first().getByRole('heading')).toHaveText(items[2].title);
    await page.getByRole('button', { name: 'Tất cả tin', exact: true }).click(); await expect(cards).toHaveCount(3);
    await page.route('**/job-card-preview-logo.svg', route => route.fulfill({ status: 404 })); await page.reload();
    await expect(cards.first().locator('.recruiter-job-card-logo img')).toHaveCount(0);
    await expect(cards.first().locator('.recruiter-job-card-logo > span')).not.toBeEmpty();
    await expect(cards.first().locator('.recruiter-job-card-company')).toHaveText(items[0].company.name);
});
