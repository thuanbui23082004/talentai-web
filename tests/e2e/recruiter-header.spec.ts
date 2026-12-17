import { mockEditableJob } from '@/mocks/fixtures/editable-job';
import { test, expect } from './interview-fixture';

test('recruiter header fits every screen and keeps account and notification controls accessible', async ({ page }, info) => {
    await page.route('**/api/bff/notifications/unread-count', route => route.fulfill({ json: { count: 3 } }));
    await page.route('**/api/bff/notifications?**', route => route.fulfill({ json: { items: [], unreadCount: 3, meta: { page: 1, pageSize: 5, totalItems: 0, totalPages: 1 } } }));
    const companyName = 'Công ty Cổ phần Công nghệ và Giải pháp Phần mềm Sao Mai';
    await page.route('**/api/bff/recruiter/company', route => route.fulfill({ json: {
        id: '00000000-0000-4000-8000-000000000100', name: companyName, verificationStatus: 'verified', createdAt: '2026-01-01T00:00:00Z',
    } }));
    for (const width of [375, 768, 1280, 1600]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/recruiter/interviews');
        const header = page.locator('.recruiter-header:visible');
        await expect(header).toHaveCount(1);
        await expect(header.locator('.account-summary strong')).toHaveText(companyName);
        await expect.poll(() => header.locator('.recruiter-brand img').evaluate(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0)).toBe(true);
        const logo = await header.locator('.recruiter-brand').boundingBox();
        const image = await header.locator('.recruiter-brand img').boundingBox();
        expect(image!.y + image!.height / 2).toBeGreaterThan(logo!.y);
        expect(image!.y + image!.height / 2).toBeLessThan(logo!.y + logo!.height);
        await expect(header.getByRole('button', { name: 'Thông báo', exact: true })).toBeInViewport();
        await expect(header.getByRole('button', { name: 'Menu tài khoản', exact: true })).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await header.screenshot({ path: info.outputPath(`recruiter-header-${width}.png`) });
        await header.getByRole('button', { name: 'Menu tài khoản', exact: true }).click();
        await expect(page.getByRole('region', { name: 'Gói dịch vụ hiện tại' })).toBeVisible();
        await page.keyboard.press('Escape');
        await header.getByRole('button', { name: 'Thông báo', exact: true }).click();
        const popup = page.getByRole('dialog', { name: 'Thông báo', exact: true });
        await expect(popup).toBeVisible();
        expect(await popup.evaluate(element => { const rect = element.getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth; })).toBe(true);
        await page.keyboard.press('Escape');
    }
});

test('recruiter search and message link remain usable in the new header', async ({ page }) => {
    await page.goto('/recruiter/interviews');
    const header = page.locator('.recruiter-header:visible');
    await expect(header).toHaveCount(1);
    const input = header.locator('.header-search input');
    await input.fill('Web Developer');
    await input.press('Enter');
    const results = page.getByRole('region', { name: 'Kết quả tìm kiếm', exact: true });
    await expect(results.getByRole('link', { name: 'Web Developer (React.js)', exact: true })).toBeVisible();
    await input.press('Escape');
    await expect(results).toBeHidden();
    await header.getByRole('link', { name: 'Tin nhắn', exact: true }).click();
    await expect(page).toHaveURL(/\/recruiter\/messages$/);
    await expect(page.getByRole('link', { name: 'Hộp thư', exact: true })).toHaveAttribute('href', '/recruiter/inbox');
});

test('candidate names stay readable before hover in header search', async ({ page }, info) => {
    const meta = { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 };
    await page.route('**/api/bff/recruiter/jobs?**', route => route.fulfill({ json: { items: [mockEditableJob], meta } }));
    const items = ['Nguyễn Minh Anh', 'Trần Hoàng Anh', 'Lê Tú Anh'].map((fullName, i) => ({
        id: '00000000-0000-4000-8000-00000000010' + i, fullName, appliedAt: '2026-12-12T00:00:00Z',
        jobTitle: i === 2 ? 'Backend Developer' : 'Frontend Developer (Junior)',
    }));
    await page.route('**/api/bff/recruiter/jobs/*/applications?**', route => route.fulfill({ json: { items, meta: { ...meta, totalItems: items.length } } }));
    await page.goto('/recruiter/interviews');
    const input = page.locator('.header-search input');
    await input.fill('Anh');
    await input.press('Enter');
    const results = page.getByRole('region', { name: 'Kết quả tìm kiếm', exact: true });
    const name = results.getByText(items[0].fullName, { exact: true });
    await expect(name).toBeVisible();
    const background = await results.evaluate(el => getComputedStyle(el).backgroundColor);
    await expect(name).not.toHaveCSS('color', background);
    await results.getByRole('link').nth(1).hover();
    await results.screenshot({ path: info.outputPath('candidate-results.png') });
    await page.keyboard.press('Escape');
    await expect(results).toBeHidden();
});
