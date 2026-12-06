import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.route('**/api/bff/me', route => route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } }));
});

test('checks OTP with the server before showing passwords and validates confirmation before reset', async ({ page }, info) => {
    await page.route('**/api/bff/auth/forgot-password', route => route.fulfill({ json: { message: 'Yêu cầu đã được tiếp nhận.' } }));
    let verifyCalls = 0;
    let resetBody: unknown;
    let releaseVerification!: () => void;
    const ready = new Promise<void>(resolve => { releaseVerification = resolve; });
    await page.route('**/api/bff/auth/verify-otp', async route => {
        verifyCalls++;
        expect(route.request().postDataJSON()).not.toHaveProperty('newPassword');
        if (route.request().postDataJSON().token !== '123456')
            return route.fulfill({ status: 400, json: { error: { code: 'INVALID_RESET_TOKEN', message: 'private' } } });
        await ready;
        await route.fulfill({ json: { message: 'Mã hợp lệ.' } });
    });
    await page.route('**/api/bff/auth/reset-password', async route => {
        resetBody = route.request().postDataJSON();
        await route.fulfill({ json: { message: 'Đặt lại mật khẩu thành công.' } });
    });

    await page.goto('/forgot-password');
    await page.getByRole('textbox', { name: 'Email đã đăng ký' }).fill('candidate@example.com');
    await page.getByRole('button', { name: 'Yêu cầu đặt lại mật khẩu' }).click();
    await expect(page.getByRole('heading', { name: 'Xác thực OTP' })).toBeVisible();
    await expect(page.getByPlaceholder('Nhập mật khẩu mới', { exact: true })).toHaveCount(0);
    const code = page.getByRole('textbox', { name: 'Mã OTP', exact: true });
    await code.fill('111111');
    await page.getByRole('button', { name: 'Xác nhận OTP', exact: true }).click();
    await expect(page.getByText(/Mã xác thực không hợp lệ hoặc đã hết hạn/)).toBeVisible();
    await expect(page.getByPlaceholder('Nhập mật khẩu mới', { exact: true })).toHaveCount(0);

    await code.fill('123456');
    await page.getByRole('button', { name: 'Xác nhận OTP', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Đang xác thực…' })).toBeDisabled();
    await expect(page.getByPlaceholder('Nhập mật khẩu mới', { exact: true })).toHaveCount(0);
    expect(resetBody).toBeUndefined();
    releaseVerification();
    await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible();
    await page.getByPlaceholder('Nhập mật khẩu mới', { exact: true }).fill('NewPassword@123');
    await page.getByPlaceholder('Nhập lại mật khẩu mới').fill('Different123!');
    await page.getByRole('button', { name: 'Đặt lại mật khẩu', exact: true }).click();
    await expect(page.getByText('Mật khẩu nhập lại chưa khớp.', { exact: true })).toBeVisible();
    expect(resetBody).toBeUndefined();
    await page.getByPlaceholder('Nhập lại mật khẩu mới').fill('NewPassword@123');
    await page.screenshot({ path: info.outputPath('password-reset-desktop.png') });
    await page.getByRole('button', { name: 'Đặt lại mật khẩu', exact: true }).click();
    await expect(page).toHaveURL(/\/login(?:\?reason=password-reset)?$/);
    expect(resetBody).toEqual({ token: '123456', newPassword: 'NewPassword@123', confirmPassword: 'NewPassword@123' });
    expect(verifyCalls).toBe(2);
});

test('supports paste, resend cooldown and cancellation on mobile without persisting OTP', async ({ page }, info) => {
    let sends = 0;
    await page.route('**/api/bff/auth/forgot-password', async route => {
        sends++;
        expect(route.request().postDataJSON()).toEqual({ email: 'candidate@example.com' });
        await route.fulfill({ json: { message: 'Yêu cầu đã được tiếp nhận.' } });
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/forgot-password');
    await page.clock.install();
    await page.getByRole('textbox', { name: 'Email đã đăng ký' }).fill('candidate@example.com');
    await page.getByRole('button', { name: 'Yêu cầu đặt lại mật khẩu' }).click();
    const resend = page.getByRole('button', { name: 'Gửi lại mã', exact: true });
    await expect(resend).toBeDisabled();
    await page.getByRole('textbox', { name: 'Mã OTP', exact: true }).evaluate(element => {
        const data = new DataTransfer();
        data.setData('text', '123456');
        element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(page.getByRole('textbox', { name: 'Mã OTP', exact: true })).toHaveValue('123456');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('otp-mobile.png') });
    await page.clock.fastForward(60000);
    await expect(resend).toBeEnabled();
    await resend.click();
    await expect(page.getByRole('textbox', { name: 'Mã OTP', exact: true })).toHaveValue('');
    await expect(resend).toBeDisabled();
    expect(sends).toBe(2);
    expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain('123456');
    await page.getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Quên mật khẩu' })).toBeVisible();
    expect(sends).toBe(2);
});

test('rechecks expiry on reset and requires verification again after reload', async ({ page }, info) => {
    await page.route('**/api/bff/auth/verify-otp', route => route.fulfill({ json: { message: 'Mã hợp lệ.' } }));
    await page.route('**/api/bff/auth/reset-password', route => route.fulfill({ status: 400, json: { error: { code: 'INVALID_RESET_TOKEN', message: 'private' } } }));
    await page.goto('/reset-password?token=123456');
    await expect(page).toHaveURL(/\/reset-password$/);
    const code = page.getByRole('textbox', { name: 'Mã OTP', exact: true });
    await expect(code).toHaveValue('');
    await code.fill('123456');
    await page.screenshot({ path: info.outputPath('otp-desktop.png') });
    await page.getByRole('button', { name: 'Xác nhận OTP', exact: true }).click();
    await page.getByPlaceholder('Nhập mật khẩu mới', { exact: true }).fill('NewPassword@123');
    await page.getByPlaceholder('Nhập lại mật khẩu mới').fill('NewPassword@123');
    await page.getByRole('button', { name: 'Đặt lại mật khẩu', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Xác thực OTP' })).toBeVisible();
    await expect(page.getByPlaceholder('Nhập mật khẩu mới', { exact: true })).toHaveCount(0);
    await expect(code).toHaveValue('');
    await code.fill('123456');
    await page.getByRole('button', { name: 'Xác nhận OTP', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Xác thực OTP' })).toBeVisible();
    await expect(code).toHaveValue('');
    await expect(page.getByPlaceholder('Nhập mật khẩu mới', { exact: true })).toHaveCount(0);
});
