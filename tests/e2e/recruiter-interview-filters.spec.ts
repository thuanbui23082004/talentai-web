import { test, expect, selectScheduleFilter } from './interview-fixture';

test('interview views and detail pages fit mobile, tablet and desktop', async ({ page }) => {
    for (const width of [375, 768, 1280, 1600]) {
        await page.setViewportSize({ width, height: 960 });
        await page.goto('/recruiter/interviews?date=2026-12-12&view=agenda');
        await expect(page.locator('.iw-appointment').first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 375, height: 900 });
    await page.locator('.iw-appointment').first().getByRole('link').click();
    const detail = page.locator('.iw-detail-page');
    await expect(detail).toBeVisible();
    const bounds = await detail.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0); expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(375);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('link', { name: 'Lịch phỏng vấn', exact: true }).click(); await expect(detail).toBeHidden();
});

test('date picker navigates months and mobile filters open from the bottom', async ({ page }, info) => {
    for (const width of [375, 768, 1280, 1600]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.goto('/recruiter/interviews?date=2026-12-12');
        if (width <= 900) await page.getByRole('button', { name: 'Chọn ngày', exact: true }).click();
        const mini = page.getByRole('region', { name: 'Chọn ngày phỏng vấn', exact: true });
        await expect(mini.getByRole('heading', { name: 'Tháng 12, 2026', exact: true })).toBeVisible();
        await expect(mini.locator('.iw-mini-grid button')).toHaveCount(35);
        await mini.getByRole('button', { name: 'Tháng sau', exact: true }).click();
        await mini.getByRole('button', { name: 'Chọn ngày 10/01/2027', exact: true }).click();
        await expect(page).toHaveURL(/date=2027-01-10/);
        await page.getByRole('button', { name: 'Hôm nay', exact: true }).click();
        await expect(page).toHaveURL(/date=2026-12-12/);
        if (width <= 900) await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
        await selectScheduleFilter(page, 'Trạng thái', 'Chờ phản hồi');
        await expect(page).toHaveURL(/filter=pending/);
        await expect(page.getByRole('combobox', { name: 'Vị trí tuyển dụng', exact: true })).toBeVisible();
        if (width <= 900) {
            const sheet = page.getByRole('dialog', { name: 'Bộ lọc lịch', exact: true });
            const rect = await sheet.boundingBox();
            expect(rect!.y + rect!.height).toBeCloseTo(1000, 0);
            expect(rect!.x).toBeGreaterThanOrEqual(0); expect(rect!.width).toBeCloseTo(width, 0);
            await sheet.screenshot({ path: info.outputPath(`filter-sheet-${width}.png`), animations: 'disabled' });
            await page.getByRole('button', { name: 'Xem lịch', exact: true }).click(); await expect(sheet).toBeHidden();
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
});

test('Vietnamese range pickers apply dates and reject an inverted range', async ({ page }) => {
    await page.goto('/recruiter/interviews?date=2026-12-12');
    await page.getByRole('button', { name: 'Khoảng ngày', exact: true }).click();
    await page.getByRole('button', { name: 'Từ ngày', exact: true }).click();
    await page.getByRole('group', { name: 'Danh sách ngày', exact: true }).getByRole('button', { name: '14/12/2026', exact: true }).click();
    await expect(page).toHaveURL(/from=2026-12-14/);
    await page.getByRole('button', { name: 'Đến ngày', exact: true }).click();
    await page.getByRole('group', { name: 'Danh sách ngày', exact: true }).getByRole('button', { name: '12/12/2026', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.' })).toBeVisible();
    await page.locator('.iw-range-popover').getByRole('button', { name: 'Đặt lại', exact: true }).click();
    await expect(page).not.toHaveURL(/from=/);
});

test('all screens default to a grouped agenda', async ({ page }) => {
    for (const width of [375, 768, 1280, 1600]) {
        await page.setViewportSize({ width, height: 960 });
        await page.goto('/recruiter/interviews?date=2026-12-12');
        await expect(page.locator('.iw-agenda')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Danh sách', exact: true })).toHaveAttribute('aria-pressed', 'true');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
});
