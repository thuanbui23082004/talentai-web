import { expect, test } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== "1", "Requires the isolated auth upstream.");
test.setTimeout(120000);
let closeAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => { closeAuth = await startSubscriptionAuthServer(); });
test.afterAll(async () => { await closeAuth?.(); });

test("recruiter notification popup uses the shared layout and marks items read", async ({ page }, info) => {
    const registration = await page.request.post("/api/bff/auth/register", {
        data: { fullName: "Nhà tuyển dụng kiểm thử", email: `notifications-${crypto.randomUUID()}@example.test`, password: "TalentAI123!", role: "recruiter", acceptedPrivacyPolicy: true },
    });
    expect(registration.status()).toBe(201);
    const csrf = await (await page.request.get("/api/bff/auth/csrf")).json();
    const catalogs = await (await page.request.get("/api/bff/recruiter/company/catalogs")).json();
    const company = await page.request.get("/api/bff/recruiter/company");
    if (company.status() === 404) {
        const created = await page.request.post("/api/bff/recruiter/company", {
            headers: { "X-CSRF-Token": csrf.csrfToken },
            data: { name: "Công ty kiểm thử thông báo", industryIds: [catalogs.industries[0].id], city: "Đà Nẵng" },
        });
        expect(created.status()).toBe(201);
    }
    let isRead = false;
    let writes = 0;
    const item = { id: "00000000-0000-4000-8000-000000000101", type: "payment_completed", title: "Thanh toán thành công", body: `Giao dịch đơn hàng #${"abc12345-".repeat(8)} (1.499.000 VNĐ) của bạn đã được xác nhận thành công.`, createdAt: "2026-11-28T10:00:00Z" };
    await page.route("**/api/bff/notifications/unread-count", route => route.fulfill({ json: { count: isRead ? 0 : 1 } }));
    await page.route("**/api/bff/notifications?**", route => route.fulfill({ json: { items: [{ ...item, isRead }], unreadCount: isRead ? 0 : 1, meta: { page: 1, pageSize: 5, totalItems: 1, totalPages: 1 } } }));
    await page.route("**/api/bff/notifications/*/read", route => { isRead = true; writes++; return route.fulfill({ json: { ...item, isRead } }); });
    await page.goto("/recruiter/account");
    const bell = page.getByRole("button", { name: "Thông báo", exact: true });
    const popup = page.getByRole("dialog", { name: "Thông báo", exact: true });
    for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 900 });
        await bell.click();
        await expect(popup).toBeVisible();
        await expect(popup.getByRole("button", { name: /Thanh toán thành công/ })).toBeVisible();
        expect(await popup.evaluate(element => { const box = element.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && element.scrollWidth <= element.clientWidth; })).toBe(true);
        await page.screenshot({ path: info.outputPath(`recruiter-notifications-${width}.png`) });
        await page.keyboard.press("Escape");
        await expect(popup).toBeHidden();
    }
    await bell.click();
    await popup.getByRole("button", { name: /Thanh toán thành công/ }).click();
    await expect.poll(() => writes).toBe(1);
    await expect(popup.getByText("Cập nhật mới nhất dành cho bạn")).toBeVisible();
    await expect(page).toHaveURL(/\/recruiter\/account$/);
    await popup.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(popup).toBeHidden();
});
