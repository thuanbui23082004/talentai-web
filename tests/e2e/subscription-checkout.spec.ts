import { expect, test, type APIRequestContext } from '@playwright/test';
import { startSubscriptionAuthServer } from '../support/subscription-auth-server';
import applicantsExample from '../../contracts/examples/job-applicants.json';
import { mockJobs } from '@/mocks/fixtures/recruiter-jobs';

test.skip(process.env.SUBSCRIPTION_DATA_MODE === 'real', 'This suite only creates mock orders.');
test.setTimeout(60000);

let authCookies: Awaited<ReturnType<APIRequestContext['storageState']>>['cookies'] = [];
let closeAuthServer: (() => Promise<void>) | undefined;
let authProfileStatus: 200 | 429 | 503 = 200;
const isolatedAuth = process.env.SUBSCRIPTION_E2E_AUTH_STUB === '1';
const authOptions = { isolateAccounts: true, profileStatus: () => authProfileStatus, retryAfter: 3 };

async function registerAccount(request: APIRequestContext) {
    const registration = await request.post('/api/bff/auth/register', { data: { fullName: 'Nhà tuyển dụng kiểm thử thanh toán', email: `checkout-${crypto.randomUUID()}@example.com`, password: 'TalentAI123!', role: 'recruiter', acceptedPrivacyPolicy: true } });
    expect(registration.status(), 'Requires the project auth gateway to register an isolated test account').toBe(201);
    const session = await registration.json();
    const catalogs = await (await request.get('/api/bff/recruiter/company/catalogs')).json();
    const company = await request.post('/api/bff/recruiter/company', { headers: { 'X-CSRF-Token': session.csrfToken }, data: { name: 'Công ty kiểm thử thanh toán', industryIds: [catalogs.industries[0].id], city: 'Đà Nẵng', description: 'Doanh nghiệp kiểm thử thanh toán gói dịch vụ.', taxCode: '0123456789' } });
    expect(company.status()).toBe(201);
    return (await request.storageState()).cookies;
}

test.beforeAll(async ({ request }) => {
    if (isolatedAuth) closeAuthServer = await startSubscriptionAuthServer(authOptions);
    else authCookies = await registerAccount(request);
});
test.afterAll(async () => { await closeAuthServer?.(); });
test.beforeEach(async ({ context, request }) => {
    authProfileStatus = 200;
    if (isolatedAuth) {
        // Isolate paid plans and pending orders for every mocked identity.
        authCookies = await registerAccount(request);
    }
    await context.addCookies(authCookies);
});
test.afterEach(() => { authProfileStatus = 200; });

test('auth 429 renders recovery, keeps the login and retries the exact filtered page', async ({ page, context }, info) => {
    test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== '1', 'Requires an isolated auth upstream to simulate 429.');
    test.setTimeout(180000);
    const original = '/recruiter/payment-history?status=CREATED';
    const before = (await context.cookies()).filter(cookie => ['access_token', 'refresh_token'].includes(cookie.name));
    authProfileStatus = 429;
    const limited = await page.request.get('/api/bff/me');
    expect(limited.status()).toBe(429);
    expect(limited.headers()['retry-after']).toBe('3');
    const response = await page.goto(original);
    // The server guard redirects to recovery with the original page in `next`. The BFF keeps
    // the machine-readable 429 and Retry-After; streamed HTML uses status 200.
    expect(response?.status()).toBe(200);
    expect(response?.headers()['cache-control']).toContain('no-store');
    await expect(page.getByRole('heading', { name: 'Vui lòng chờ một chút', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/session-unavailable\?/);
    expect(new URL(page.url()).searchParams.get('next')).toBe(original);
    expect(new URL(page.url()).searchParams.get('reason')).toBe('rate-limited');
    const retry = page.getByRole('button', { name: 'Thử lại', exact: true });
    await expect(retry).toBeDisabled();
    await page.screenshot({ path: info.outputPath('auth-rate-limit-desktop.png') });
    await expect(retry).toBeEnabled({ timeout: 10000 });
    const after = (await context.cookies()).filter(cookie => ['access_token', 'refresh_token'].includes(cookie.name));
    expect(after).toEqual(before);
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('auth-rate-limit-mobile.png') });
    authProfileStatus = 200;
    await retry.click();
    await expect(page.getByRole('heading', { name: 'Lịch sử thanh toán', exact: true })).toBeVisible();
    await expect(page).toHaveURL(`http://127.0.0.1:3100${original}`);
    await expect(page.getByRole('heading', { name: 'Vui lòng chờ một chút', exact: true })).toHaveCount(0);
});

test('AI entry offers an upgrade for Free without loading scores or blocking applicants', async ({ page }, info) => {
    test.setTimeout(180000);
    const jobId = applicantsExample.items[0].jobId;
    let allowed = false;
    let matchingCalls = 0;
    await page.route('**/api/bff/subscriptions/me', route => route.fulfill({ json: { status: 'ACTIVE', plan: { code: allowed ? 'BASIC' : 'FREE', name: allowed ? 'Gói Tiêu Chuẩn (Basic)' : 'Gói Khởi Động (Free)' }, startedAt: new Date(Date.now() - 86400000).toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(), quotas: { AI_MATCHING: { limit: allowed } } } }));
    await page.route('**/api/bff/recruiter/jobs**', route => route.fulfill({ json: route.request().url().includes('/applications') ? applicantsExample : { items: [{ ...mockJobs[0], id: jobId }], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }));
    await page.route('**/api/bff/matching/**', route => {
        matchingCalls++;
        return route.fulfill({ json: route.request().method() === 'POST' ? [] : { jobId, page: 0, size: 20, total: 0, items: [] } });
    });
    await page.goto(`/recruiter/candidates?jobId=${jobId}`);
    await expect(page.getByRole('heading', { name: applicantsExample.items[0].fullName, exact: true })).toBeVisible();
    const entry = page.getByRole('button', { name: 'Bảng xếp hạng AI', exact: true });
    await expect(entry).toBeEnabled();
    await expect(page.getByText('Không tải được điểm AI', { exact: true })).toHaveCount(0);
    await expect(page.locator('.job-applicant-ai-score')).toHaveCount(0);
    await entry.click();
    const popup = page.getByRole('dialog');
    await expect(popup).toContainText('Nâng cấp gói để sử dụng bảng AI');
    await expect(popup.getByRole('link', { name: 'Xem các gói dịch vụ' })).toHaveAttribute('href', '/recruiter/pricing');
    expect(matchingCalls).toBe(0);
    await page.screenshot({ path: info.outputPath('ai-upgrade-desktop.png') });
    await popup.getByRole('button', { name: 'Để sau', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/recruiter/candidates\\?jobId=${jobId}$`));
    await page.setViewportSize({ width: 375, height: 812 });
    await entry.click();
    await expect(popup).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('ai-upgrade-mobile.png') });
    await popup.getByRole('button', { name: 'Để sau', exact: true }).click();
    await page.goto(`/recruiter/candidates/ai?jobId=${jobId}`);
    await expect(popup).toBeVisible();
    expect(matchingCalls).toBe(0);
    allowed = true;
    await page.goto(`/recruiter/candidates?jobId=${jobId}`);
    await expect(entry).toBeEnabled();
    await expect(page.locator('.job-applicant-ai-score').first()).toBeVisible();
    await entry.click();
    await expect(page).toHaveURL(new RegExp(`/recruiter/candidates/ai\\?jobId=${jobId}$`));
    await expect(page.getByText('Chưa có hồ sơ đã được AI chấm điểm.', { exact: true })).toBeVisible();
    expect(matchingCalls).toBeGreaterThan(0);
    await expect(popup).toHaveCount(0);
});

test('account menu shows the active plan and makes it accessible on mobile', async ({ page }, info) => {
    test.setTimeout(120000);
    await page.route('**/api/bff/subscriptions/me', route => route.fulfill({ json: { status: 'ACTIVE', plan: { code: 'PRO', name: 'Gói Nâng Cao (Pro)' }, expiresAt: '2026-12-27T00:00:00Z' } }));
    await page.goto('/recruiter/pricing');
    const menu = page.locator('.recruiter-account-menu');
    await expect(menu.locator('summary')).toContainText('Gói Nâng Cao (Pro)');
    await menu.locator('summary').click();
    await expect(menu.getByRole('link', { name: 'Quản lý gói' })).toBeVisible();
    await expect(menu).toContainText('Hiệu lực đến 27/12/2026');
    await page.screenshot({ path: info.outputPath('account-plan-desktop.png') });
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 375, height: 812 });
    await menu.locator('summary').click();
    await expect(menu.getByRole('status')).toHaveText('Gói Nâng Cao (Pro)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('account-plan-mobile.png') });
    await page.route('**/api/bff/subscriptions/me', route => route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'Unavailable' } } }));
    await page.reload();
    await menu.locator('summary').click();
    await expect(menu.getByRole('button', { name: 'Thử tải lại gói' })).toBeVisible();
    await expect(menu.getByRole('status')).toHaveText('Chưa tải được gói');
});

test('recovers missing order IDs with the original key and checks fresh cancellation status', async ({ page }) => {
    const key = crypto.randomUUID();
    const csrf = (await (await page.request.get('/api/bff/auth/csrf')).json()).csrfToken;
    const headers = { Origin: 'http://127.0.0.1:3100', 'X-CSRF-Token': csrf };
    const created = await page.request.post('/api/bff/orders', { headers: { ...headers, 'Idempotency-Key': key }, data: { itemType: 'SUBSCRIPTION', itemId: '4a7f01c8-8924-42b7-a38f-9a489d81d290', paymentMethod: 'ZALOPAY', returnUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=return`, cancelUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=cancel` } });
    expect(created.status()).toBe(201);
    const value = await created.json();
    const cancelled = await (await page.request.post(`/api/bff/orders/${value.orderId}/cancel`, { headers })).json();
    expect(cancelled.status).toBe('CANCELLED');
    let historyReads = 0;
    await page.route('**/api/bff/orders/my*', route => {
        historyReads++;
        return route.fulfill({ json: { items: [cancelled], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } });
    });
    await page.route('**/api/bff/orders', async route => {
        expect(route.request().headers()['idempotency-key']).toBe(key);
        expect(route.request().postDataJSON()).toMatchObject({ itemId: value.itemId, paymentMethod: 'ZALOPAY' });
        const response = await route.fetch();
        // Real BE replays the creation response even after the order was cancelled.
        await route.fulfill({ response, json: { ...await response.json(), status: 'PENDING' } });
    });
    await page.goto('/recruiter/pricing');
    let writes = 0;
    page.on('request', request => { if (request.method() === 'POST' && request.url().endsWith('/api/bff/orders')) writes++; });
    for (const withId of [false, true]) {
        await page.evaluate(({ key, orderId }) => sessionStorage.setItem('talentai:subscription-checkout', JSON.stringify({ key, planId: '4a7f01c8-8924-42b7-a38f-9a489d81d290', method: 'ZALOPAY', ...(orderId ? { orderId } : {}) })), { key, orderId: withId ? value.orderId : undefined });
        await page.getByRole('button', { name: 'Đăng ký Gói Nâng Cao (Pro)', exact: true }).click();
        if (!withId) {
            const resume = page.getByRole('button', { name: 'Tiếp tục đăng ký trước', exact: true });
            await expect(resume).toBeEnabled();
            expect(writes).toBe(0);
            await resume.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
        }
        await expect(page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Tiếp tục đăng ký trước', exact: true })).toHaveCount(0);
        await page.getByRole('radio', { name: 'MoMo', exact: true }).check();
        expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('talentai:subscription-checkout')!).finished)).toBe(true);
        await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    }
    expect(writes).toBe(1);
    expect(historyReads).toBe(0);
});

test('confirms price, prevents duplicate submit, activates the paid plan and survives reload', async ({ page }, info) => {
    let creates = 0;
    await page.route('**/api/bff/orders', async route => {
        if (route.request().method() === 'POST') {
            creates++;
            const body = route.request().postDataJSON();
            expect(body).toMatchObject({ itemType: 'SUBSCRIPTION', paymentMethod: 'VNPAY' });
            expect(body).not.toHaveProperty('amount');
            expect(route.request().headers()['idempotency-key']).toBeTruthy();
            await new Promise(resolve => setTimeout(resolve, 500));
        }
        await route.continue();
    });
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Tiêu Chuẩn (Basic)', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('499,000 VNĐ');
    await expect(dialog.getByRole('radio', { name: /VNPay/ })).toBeChecked();
    for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        const methods = dialog.getByRole('radio');
        await expect(methods).toHaveCount(3);
        const positions = await methods.evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
        expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(2);
        const logos = dialog.getByRole('group', { name: 'Phương thức thanh toán' }).locator('img');
        await expect(logos).toHaveCount(3);
        await expect.poll(() => logos.evaluateAll(elements => elements.every(element => (element as HTMLImageElement).naturalWidth > 0))).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: info.outputPath(`payment-methods-${width}.png`) });
    }
    await page.screenshot({ path: info.outputPath('checkout-confirmation-desktop.png'), fullPage: true });
    await dialog.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
    await expect(page).toHaveURL(/\/recruiter\/billing\/result\?orderId=/, { timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công', exact: true })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Gói đã được kích hoạt', exact: true })).toBeVisible();
    expect(creates).toBe(1);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công', exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath('payment-success-desktop.png'), fullPage: true });
    await page.getByRole('link', { name: 'Quay lại bảng giá', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Đăng ký Gói Tiêu Chuẩn (Basic)', exact: true })).toBeDisabled();
    await expect(page.getByRole('region', { name: 'Gói dịch vụ hiện tại' })).toContainText('Đang sử dụng: Gói Tiêu Chuẩn (Basic)');
});

test('renders failed payment and permits a fresh purchase on mobile', async ({ page }, info) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.route('**/api/bff/orders/*/status', route => route.continue({ headers: { ...route.request().headers(), 'x-mock-scenario': 'failed' } }));
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Nâng Cao (Pro)', exact: true }).click();
    await page.getByRole('radio', { name: 'MoMo', exact: true }).check();
    await expect(page.getByRole('dialog')).toContainText('1,499,000 VNĐ');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('checkout-confirmation-mobile.png'), fullPage: true });
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Thanh toán thất bại', exact: true })).toBeVisible({ timeout: 20000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('payment-failed-mobile.png'), fullPage: true });
});

test('cancels a pending order and ignores forged success query parameters', async ({ page }) => {
    await page.route('**/api/bff/orders/*/status', route => route.continue({ headers: { ...route.request().headers(), 'x-mock-scenario': 'pending' } }));
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Nâng Cao (Pro)', exact: true }).click();
    await page.getByRole('radio', { name: 'ZaloPay', exact: true }).check();
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Đang xử lý thanh toán', exact: true })).toBeVisible();
    await page.goto(`${page.url()}&status=PAID&result=success`);
    await expect(page.getByRole('heading', { name: 'Đang xử lý thanh toán', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Hủy đơn hàng', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận hủy đơn', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Thanh toán đã hủy', exact: true })).toBeVisible();
    await page.goto('/recruiter/billing/result?status=PAID&result=success');
    await expect(page.getByRole('heading', { name: 'Chưa xác định được giao dịch', exact: true })).toBeVisible();
});

test('stops pending polling at 30 checks and supports an explicit retry', async ({ page }) => {
    test.setTimeout(120000);
    let checks = 0;
    await page.route('**/api/bff/orders/*/status', route => { checks++; return route.continue({ headers: { ...route.request().headers(), 'x-mock-scenario': 'pending' } }); });
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Nâng Cao (Pro)', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Đang xử lý thanh toán', exact: true })).toBeVisible();
    const firstCheck = Number(await page.locator('[data-payment-check]').getAttribute('data-payment-check'));
    await page.clock.install();
    for (let i = firstCheck + 1; i <= 30; i++) {
        await page.clock.runFor(3100);
        await expect(page.locator('[data-payment-check]')).toHaveAttribute('data-payment-check', String(i));
    }
    await expect(page.getByText('Đã dừng tự động kiểm tra sau 30 lần.', { exact: false })).toBeVisible({ timeout: 15000 });
    expect(checks).toBe(30);
    await page.clock.runFor(15000);
    expect(checks).toBe(30);
    await page.getByRole('button', { name: 'Kiểm tra lại trạng thái', exact: true }).click();
    await expect.poll(() => checks).toBeGreaterThan(30);
});

test('recovers an ambiguous creation error with the same key and resolves the provider callback', async ({ page }) => {
    const keys: string[] = [];
    const ids: string[] = [];
    await page.route('**/api/bff/orders', async route => {
        keys.push(route.request().headers()['idempotency-key']);
        const response = await route.fetch();
        const order = await response.json();
        ids.push(order.orderId);
        if (keys.length === 1) await route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'untrusted technical error' } } });
        else await route.fulfill({ response, json: { ...order, paymentUrl: route.request().postDataJSON().returnUrl } });
    });
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Nâng Cao (Pro)', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    const notice = page.locator('.ui-toast').filter({ hasText: 'Chưa thể xác nhận' });
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: 'Đóng thông báo', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Tiếp tục đăng ký trước', exact: true }).click();
    await expect(page).toHaveURL(/\/billing\/result\?orderId=/, { timeout: 20000 });
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
    expect(new Set(ids).size).toBe(1);
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công', exact: true })).toBeVisible({ timeout: 20000 });
});

test('keeps VietQR image links in the app, retries the QR and confirms activation', async ({ page }) => {
    const qrUrl = 'https://example.test/vietqr.png';
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9uoAAAAASUVORK5CYII=';
    let imageAvailable = false;
    let paid = false;
    let creates = 0;
    await page.route(qrUrl, route => imageAvailable
        ? route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') })
        : route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.route('**/api/bff/orders', async route => {
        creates++;
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...await response.json(), paymentProvider: 'VIETQR', paymentUrl: qrUrl, qrCodeUrl: qrUrl } });
    });
    await page.route('**/api/bff/orders/*/status', async route => {
        const response = await route.fetch({ headers: { ...route.request().headers(), 'x-mock-scenario': paid ? 'paid' : 'pending' } });
        await route.fulfill({ response, json: { ...await response.json(), paymentUrl: qrUrl, qrCodeUrl: qrUrl } });
    });
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Tiêu Chuẩn (Basic)', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    await expect(page).toHaveURL(/\/recruiter\/billing\/result\?orderId=/);
    await expect(page.getByRole('heading', { name: 'Thanh toán bằng VietQR', exact: true })).toBeVisible();
    await expect(page.getByText('Chưa tải được mã QR.', { exact: false })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Mở mã QR trong tab mới' })).toHaveAttribute('href', qrUrl);
    await expect(page.getByRole('button', { name: 'Tiếp tục thanh toán', exact: true })).toHaveCount(0);
    imageAvailable = true;
    await page.getByRole('button', { name: 'Tải lại chi tiết đơn', exact: true }).click();
    await expect(page.getByRole('img', { name: 'Mã QR thanh toán của đơn hàng' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('img', { name: 'Mã QR thanh toán của đơn hàng' })).toBeVisible();
    paid = true;
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công', exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Gói đã được kích hoạt', exact: true })).toBeVisible();
    expect(creates).toBe(1);
});

test('displays a QR-only response without requiring a payment link', async ({ page }) => {
    const qr = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9uoAAAAASUVORK5CYII=';
    await page.route('**/api/bff/orders', async route => { const response = await route.fetch(); await route.fulfill({ response, json: { ...await response.json(), paymentUrl: null, qrCodeUrl: qr } }); });
    await page.route('**/api/bff/orders/*/status', async route => {
        const response = await route.fetch({ headers: { ...route.request().headers(), 'x-mock-scenario': 'pending' } });
        await route.fulfill({ response, json: { ...await response.json(), paymentUrl: null, qrCodeUrl: qr } });
    });
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Tiêu Chuẩn (Basic)', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Đang xử lý thanh toán', exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Mã QR thanh toán của đơn hàng', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tiếp tục thanh toán', exact: true })).toHaveCount(0);
});

test('keeps payment success distinct from delayed subscription activation', async ({ page }) => {
    let holdActivation = true;
    await page.route('**/api/bff/subscriptions/me', async route => {
        const response = await route.fetch();
        const subscription = await response.json();
        await route.fulfill({ response, json: holdActivation ? { ...subscription, plan: { code: 'FREE', name: 'Gói Khởi Động (Free)' }, status: 'ACTIVE' } : subscription });
    });
    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Tiêu Chuẩn (Basic)', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công', exact: true })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Đang cập nhật gói của bạn', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Gói đã được kích hoạt', exact: true })).toHaveCount(0);
    holdActivation = false;
    await expect(page.getByRole('heading', { name: 'Gói đã được kích hoạt', exact: true })).toBeVisible({ timeout: 10000 });
});

test('payment history lists real mock orders, paginates, filters, retries and opens an order on mobile', async ({ page }, info) => {
    test.setTimeout(90000);
    const initialTotal = (await (await page.request.get('/api/bff/orders/my')).json()).meta.totalItems;
    const csrf = (await (await page.request.get('/api/bff/auth/csrf')).json()).csrfToken;
    let lastId = '';
    for (let i = 0; i < 11; i++) {
        const key = crypto.randomUUID();
        const response = await page.request.post('/api/bff/orders', { headers: { Origin: 'http://127.0.0.1:3100', 'X-CSRF-Token': csrf, 'Idempotency-Key': key }, data: { itemType: 'SUBSCRIPTION', itemId: '4a7f01c8-8924-42b7-a38f-9a489d81d290', returnUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=return`, cancelUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=cancel` } });
        expect(response.status()).toBe(201);
        lastId = (await response.json()).orderId;
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/recruiter/payment-history');
    await expect(page.locator('article')).toHaveCount(10);
    await expect(page.getByRole('link', { name: 'Xem giao dịch', exact: true }).first()).toHaveAttribute('href', `/recruiter/billing/result?orderId=${lastId}`);
    await expect(page.locator('article').first()).toContainText('499,000 VNĐ');
    await page.screenshot({ path: info.outputPath('payment-history-desktop.png'), fullPage: true });
    await page.getByRole('button', { name: 'Trang sau', exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('article')).toHaveCount(Math.min(10, initialTotal + 1));
    await page.reload();
    await expect(page.locator('article')).toHaveCount(Math.min(10, initialTotal + 1));
    await page.getByRole('combobox', { name: 'Trạng thái thanh toán' }).click();
    await page.getByRole('option', { name: 'Đã hoàn tiền', exact: true }).click();
    await expect(page).toHaveURL(/status=REFUNDED/);
    await expect(page.getByRole('heading', { name: 'Không có giao dịch phù hợp' })).toBeVisible();
    await page.getByRole('button', { name: 'Xem tất cả giao dịch', exact: true }).click();
    let historyError = true;
    await page.route('**/api/bff/orders/my*', route => historyError ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'private backend error' } } }) : route.continue());
    await page.getByRole('button', { name: 'Làm mới', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Không thể tải lịch sử thanh toán' })).toBeVisible();
    historyError = false;
    // Dispatch in-place so window-focus refetch cannot remove the error action
    // between Playwright's focus/scroll steps and the actual click.
    await page.getByRole('button', { name: 'Thử lại', exact: true }).evaluate(button => (button as HTMLButtonElement).click());
    await expect(page.locator('article')).toHaveCount(10);
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('payment-history-mobile.png'), fullPage: true });
    await page.getByRole('link', { name: 'Xem giao dịch', exact: true }).first().click();
    await expect(page).toHaveURL(new RegExp(`orderId=${lastId}`));
});

test('pending checkout explains the previous plan and resumes it without asking users to remember the method', async ({ page }, info) => {
    const openCheckout = async () => {
        await expect(page.getByRole('region', { name: 'Gói dịch vụ hiện tại' })).toContainText('Đang sử dụng');
        const pro = page.getByRole('button', { name: 'Đăng ký Gói Nâng Cao (Pro)', exact: true });
        await (await pro.isEnabled() ? pro : page.getByRole('button', { name: 'Đăng ký Gói Tiêu Chuẩn (Basic)', exact: true })).click();
    };
    const key = crypto.randomUUID();
    await page.goto('/recruiter/pricing');
    await page.evaluate(key => sessionStorage.setItem('talentai:subscription-checkout', JSON.stringify({ key, planId: '4a7f01c8-8924-42b7-a38f-9a489d81d290', method: 'BANK' })), key);
    let creates = 0;
    await page.route('**/api/bff/orders', async route => {
        creates++;
        expect(route.request().postDataJSON().itemId).toBe('4a7f01c8-8924-42b7-a38f-9a489d81d290');
        expect(route.request().postDataJSON()).toMatchObject({ paymentMethod: 'VNPAY' });
        expect(route.request().headers()['idempotency-key']).toBe(key);
        await route.continue();
    });
    await openCheckout();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Gói Tiêu Chuẩn (Basic)');
    await expect(dialog).toContainText('VNPay');
    await expect(dialog.getByRole('link', { name: 'Xem lịch sử thanh toán' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true })).toHaveCount(0);
    expect(creates).toBe(0);
    await dialog.getByRole('button', { name: 'Tiếp tục đăng ký trước', exact: true }).click();
    await expect(page).toHaveURL(/billing\/result\?orderId=/, { timeout: 20000 });
    expect(creates).toBe(1);
    const orderId = new URL(page.url()).searchParams.get('orderId');
    await page.goto('/recruiter/pricing');
    await page.evaluate(({ key, orderId }) => sessionStorage.setItem('talentai:subscription-checkout', JSON.stringify({ key, planId: '4a7f01c8-8924-42b7-a38f-9a489d81d290', method: 'BANK', orderId })), { key, orderId });
    await page.setViewportSize({ width: 375, height: 812 });
    await openCheckout();
    await expect(dialog.getByRole('button', { name: 'Xem giao dịch trước', exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath('checkout-recovery-mobile.png') });
    await dialog.getByRole('button', { name: 'Xem giao dịch trước', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`orderId=${orderId}`));
    expect(creates).toBe(1);
});

test('redirects VNPay sandbox paymentUrl with empty qrCodeUrl and displays VNPay continue action while pending', async ({ page }) => {
    const sandboxUrl = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef=1795737600999';
    let createdOrderId = '';
    await page.route('https://sandbox.vnpayment.vn/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body><h1>VNPay Sandbox</h1></body></html>' }));
    await page.route('**/api/bff/orders', async route => {
        if (route.request().method() === 'POST') {
            const response = await route.fetch();
            const json = await response.json();
            createdOrderId = json.orderId;
            await route.fulfill({ response, json: { ...json, paymentProvider: 'VNPAY', paymentUrl: sandboxUrl, qrCodeUrl: '' } });
            return;
        }
        await route.continue();
    });
    await page.route('**/api/bff/orders/*', async route => {
        if (route.request().url().endsWith('/status') || route.request().url().endsWith('/cancel')) {
            await route.continue();
            return;
        }
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...await response.json(), paymentProvider: 'VNPAY', paymentUrl: sandboxUrl, qrCodeUrl: '' } });
    });
    await page.route('**/api/bff/orders/*/status', async route => {
        const response = await route.fetch({ headers: { ...route.request().headers(), 'x-mock-scenario': 'pending' } });
        await route.fulfill({ response, json: { ...await response.json(), paymentUrl: sandboxUrl, qrCodeUrl: '' } });
    });

    await page.goto('/recruiter/pricing');
    await page.getByRole('button', { name: 'Đăng ký Gói Tiêu Chuẩn (Basic)', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận và thanh toán', exact: true }).click();
    await expect(page).toHaveURL(/https:\/\/sandbox\.vnpayment\.vn\/paymentv2\/vpcpay\.html/, { timeout: 15000 });

    await page.goto(`/recruiter/billing/result?orderId=${createdOrderId}`);
    await expect(page.getByRole('heading', { name: 'Thanh toán qua VNPay', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tiếp tục thanh toán qua VNPay', exact: true })).toBeVisible();
});

test('forwards VNPay returnUrl query string to webhook return endpoint, updates PAID and activates plan', async ({ page }) => {
    const key = crypto.randomUUID();
    const csrf = (await (await page.request.get('/api/bff/auth/csrf')).json()).csrfToken;
    const created = await page.request.post('/api/bff/orders', {
        headers: { Origin: 'http://127.0.0.1:3100', 'X-CSRF-Token': csrf, 'Idempotency-Key': key },
        data: {
            itemType: 'SUBSCRIPTION',
            itemId: '4a7f01c8-8924-42b7-a38f-9a489d81d290',
            paymentMethod: 'VNPAY',
            returnUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=return`,
            cancelUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=cancel`,
        },
    });
    expect(created.status()).toBe(201);
    const order = await created.json();
    const webhookQueries: string[] = [];
    page.on('request', req => {
        if (req.url().includes('/api/bff/webhooks/vnpay/return')) {
            webhookQueries.push(new URL(req.url()).search);
        }
    });

    await page.goto('/recruiter/pricing');
    await page.evaluate(({ key, order }) => {
        sessionStorage.setItem('talentai:subscription-checkout', JSON.stringify({
            key,
            planId: order.itemId,
            method: 'VNPAY',
            orderId: order.orderId,
            orderCode: order.orderCode,
        }));
    }, { key, order });

    await page.goto(`/recruiter/billing/result?checkout=${key}&result=return&vnp_Amount=49900000&vnp_OrderInfo=Thanh+toan+goi+Basic&vnp_ResponseCode=00&vnp_TransactionStatus=00&vnp_TxnRef=${order.orderCode}&vnp_SecureHash=validhash123`);
    await expect(page).toHaveURL(`/recruiter/billing/result?orderId=${order.orderId}`, { timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công', exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Gói đã được kích hoạt', exact: true })).toBeVisible({ timeout: 15000 });
    expect(webhookQueries).toHaveLength(1);
    expect(webhookQueries[0]).toContain('vnp_OrderInfo=Thanh+toan+goi+Basic');
    expect(webhookQueries[0]).not.toContain('checkout=');
    expect(webhookQueries[0]).not.toContain('result=');

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công', exact: true })).toBeVisible();
    expect(webhookQueries).toHaveLength(1);
});

test('keeps PENDING status when VNPay return signature fails verification', async ({ page }) => {
    const key = crypto.randomUUID();
    const csrf = (await (await page.request.get('/api/bff/auth/csrf')).json()).csrfToken;
    const created = await page.request.post('/api/bff/orders', {
        headers: { Origin: 'http://127.0.0.1:3100', 'X-CSRF-Token': csrf, 'Idempotency-Key': key },
        data: {
            itemType: 'SUBSCRIPTION',
            itemId: '4a7f01c8-8924-42b7-a38f-9a489d81d290',
            paymentMethod: 'VNPAY',
            returnUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=return`,
            cancelUrl: `http://127.0.0.1:3100/recruiter/billing/result?checkout=${key}&result=cancel`,
        },
    });
    const order = await created.json();
    await page.route('**/api/bff/orders/*/status', route => route.continue({ headers: { ...route.request().headers(), 'x-mock-scenario': 'pending' } }));
    await page.goto('/recruiter/pricing');
    await page.evaluate(({ key, order }) => {
        sessionStorage.setItem('talentai:subscription-checkout', JSON.stringify({
            key,
            planId: order.itemId,
            method: 'VNPAY',
            orderId: order.orderId,
            orderCode: order.orderCode,
        }));
    }, { key, order });

    await page.goto(`/recruiter/billing/result?checkout=${key}&result=return&vnp_Amount=49900000&vnp_ResponseCode=00&vnp_TxnRef=${order.orderCode}&vnp_SecureHash=invalid`);
    await expect(page.getByRole('heading', { name: 'Đang xử lý thanh toán', exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Chưa thể đồng bộ kết quả trực tiếp từ VNPay.', { exact: false })).toBeVisible();
});
