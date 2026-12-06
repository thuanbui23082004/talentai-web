import { expect, test } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";
import { settingsPngBase64 } from "@/mocks/fixtures/settings-files";

test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== "1", "Requires the isolated auth upstream.");
test.setTimeout(120000);
let closeAuth: (() => Promise<void>) | undefined;
const socialAvatarUrl = "https://avatars.example.test/social-avatar.png";
test.beforeAll(async () => { closeAuth = await startSubscriptionAuthServer({ role: "CANDIDATE", displayName: "Nguyễn Văn An", avatarUrl: socialAvatarUrl }); });
test.afterAll(async () => { await closeAuth?.(); });

test("candidate changes and removes an avatar from account settings", async ({ page }, info) => {
    const feedback = async (text: string) => {
        const toast = page.locator('.ui-toast').filter({ hasText: text });
        await expect(toast).toBeVisible();
        await toast.getByRole('button', { name: 'Đóng thông báo', exact: true }).click();
    };
    let hasSocialAvatar = true;
    await page.route("**/social-avatar.png", route => route.fulfill({ contentType: "image/png", body: Buffer.from(settingsPngBase64, "base64") }));
    await page.route("**/api/bff/me", async route => {
        const response = await route.fetch();
        const user = await response.json();
        await route.fulfill({ response, json: { ...user, avatarUrl: hasSocialAvatar ? socialAvatarUrl : undefined } });
    });
    const registered = await page.request.post("/api/bff/auth/register", {
        data: { fullName: "Nguyễn Văn An", email: `avatar-${crypto.randomUUID()}@example.test`, password: "TalentAI123!", role: "candidate", acceptedPrivacyPolicy: true },
    });
    expect(registered.status()).toBe(201);
    await page.goto("/candidate/settings");
    const section = page.getByRole("region", { name: "Ảnh đại diện", exact: true });
    const input = section.getByLabel("Chọn ảnh đại diện");
    await expect(section.getByRole("button", { name: "Thay đổi ảnh" })).toBeEnabled();
    if (await section.getByRole("button", { name: "Xóa ảnh" }).isEnabled()) {
        await section.getByRole("button", { name: "Xóa ảnh" }).click();
        await feedback("Đã xóa ảnh đại diện.");
    }
    await expect(section.getByRole("button", { name: "Xóa ảnh" })).toBeDisabled();
    await expect(section.locator("img")).toHaveAttribute("src", socialAvatarUrl);
    await page.goto("/candidate/profile");
    const personalInfo = page.getByRole("region", { name: "Thông tin cá nhân", exact: true });
    await expect(personalInfo.locator("img")).toHaveAttribute("src", socialAvatarUrl);
    await page.goto("/candidate/settings");
    let writes = 0;
    page.on("request", request => { if (request.url().endsWith("/candidate/avatar") && request.method() === "POST") writes++; });
    await input.setInputFiles({ name: "avatar.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
    await feedback("JPG, PNG hoặc WebP");
    await input.setInputFiles({ name: "large.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
    await feedback("tối đa 5 MB");
    expect(writes).toBe(0);

    const png = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1600;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "#6633cc";
        context.fillRect(0, 0, 1600, 1600);
        return canvas.toDataURL("image/png").split(",")[1];
    });
    const file = { name: "avatar.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") };
    let sentSize = 0;
    let sentType = "";
    await page.route("**/api/bff/candidate/avatar", async route => {
        if (route.request().method() === "POST") {
            const payload = route.request().postDataBuffer();
            const body = await new Request("http://localhost/upload", { method: "POST", headers: route.request().headers(), body: payload ? Uint8Array.from(payload) : null }).formData();
            const sent = body.get("file") as File;
            sentSize = sent.size;
            sentType = sent.type;
        }
        await route.continue();
    });
    await input.setInputFiles(file);
    await feedback("Đã cập nhật ảnh đại diện.");
    expect(sentSize).toBeLessThan(file.buffer.length);
    expect(sentType).toBe("image/webp");
    await page.unroute("**/api/bff/candidate/avatar");
    const preview = section.locator("img");
    await expect(preview).toHaveAttribute("src", /\/api\/mock-media\//);
    const url = await preview.getAttribute("src");
    const menu = page.locator('summary[aria-label="Tài khoản Nguyễn Văn An"]');
    await expect(menu.locator("img")).toHaveAttribute("src", url!);
    await page.goto("/candidate/profile");
    await expect(personalInfo.locator("img")).toHaveAttribute("src", url!);
    await page.goto("/candidate/settings");

    await page.route("**/api/bff/candidate/avatar", route => route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE", message: "private storage error" } } }));
    await input.setInputFiles(file);
    await feedback("Chưa xác nhận được kết quả");
    await expect(preview).toHaveAttribute("src", url!);
    await page.unroute("**/api/bff/candidate/avatar");
    await section.getByRole("button", { name: "Kiểm tra ảnh đã lưu" }).click();
    await feedback("Đã tải lại ảnh hiện tại");
    await page.reload();
    await expect(preview).toHaveAttribute("src", url!);

    // The public header must use the saved profile image, including after reload.
    await page.goto("/");
    const homeAccount = page.getByRole("link", { name: "Tài khoản của Nguyễn Văn An", exact: true });
    await expect(homeAccount.locator("img")).toHaveAttribute("src", url!);
    await page.reload();
    await expect(homeAccount.locator("img")).toHaveAttribute("src", url!);
    await page.goto("/candidate/settings");
    await expect(preview).toHaveAttribute("src", url!);

    for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: info.outputPath(`avatar-settings-${width}.png`), fullPage: true });
    }
    await section.getByRole("button", { name: "Xóa ảnh" }).click();
    await feedback("Đã xóa ảnh đại diện.");
    await expect(section.locator("img")).toHaveAttribute("src", socialAvatarUrl);
    await expect(menu.locator("img")).toHaveAttribute("src", socialAvatarUrl);
    await page.reload();
    await expect(section.getByRole("button", { name: "Xóa ảnh" })).toBeDisabled();
    await expect(section.locator("img")).toHaveAttribute("src", socialAvatarUrl);
    await page.goto("/candidate/profile");
    await expect(personalInfo.locator("img")).toHaveAttribute("src", socialAvatarUrl);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await expect(homeAccount).toBeVisible();
    await expect(homeAccount.locator("img")).toHaveAttribute("src", socialAvatarUrl);
    hasSocialAvatar = false;
    await page.reload();
    await expect(homeAccount).toBeVisible();
    await expect(homeAccount.locator("img")).toHaveCount(0);
    await page.goto("/candidate/settings");
    await expect(section.getByRole("button", { name: "Thay đổi ảnh" })).toBeEnabled();
    await expect(section.locator("img")).toHaveCount(0);
});
