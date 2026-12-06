import { expect, test } from "@playwright/test";

test("hot jobs load from the API and preserve the filter in search", async ({ page, request }, info) => {
    const response = await request.get("/api/bff/jobs?hotOnly=true&pageSize=6");
    const { items } = await response.json();
    await page.goto("/");
    const hot = page.getByRole("region", { name: "Việc làm hot", exact: true });
    await expect(hot.locator("article")).toHaveCount(items.length);
    for (const item of items) {
        await expect(hot.getByRole("heading", { name: item.title, exact: true })).toBeVisible();
    }
    await hot.screenshot({ path: info.outputPath("hot-cards-desktop.png") });
    await page.setViewportSize({ width: 375, height: 900 });
    await hot.locator("article").first().screenshot({ path: info.outputPath("hot-card-mobile.png") });
    await page.setViewportSize({ width: 1280, height: 900 });

    await hot.getByRole("button", { name: "An Giang", exact: true }).click();
    await expect(hot.locator("article")).toHaveCount(1);
    await expect(hot.getByRole("link", { name: "Xem thêm" })).toHaveAttribute("href", "/jobs?hotOnly=true&city=An+Giang");
    await hot.getByRole("link", { name: "Xem thêm" }).click();
    await expect(page).toHaveURL(/hotOnly=true/);
    await expect(page.getByText("Tìm thấy 1 việc làm")).toBeVisible();
    await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
    await expect(page).toHaveURL(/hotOnly=true/);
});

test("hot jobs show loading, empty and recoverable error states", async ({ page }) => {
    await page.goto("/");
    const hot = page.getByRole("region", { name: "Việc làm hot", exact: true });
    await page.route("**/api/bff/jobs?*", async (route) => {
        const params = new URL(route.request().url()).searchParams;
        if (params.get("hotOnly") === "true" && params.get("city") === "Bến Tre") {
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        await route.continue();
    });
    await hot.getByRole("button", { name: "Bến Tre", exact: true }).click();
    await expect(hot.getByText("Đang tải việc làm", { exact: true })).toBeVisible();
    await expect(hot.getByText("Chưa có việc làm tại địa điểm này")).toBeVisible();
    await hot.getByRole("button", { name: "Xóa lọc địa điểm" }).click();
    await expect(hot.locator("article")).toHaveCount(6);

    await page.unroute("**/api/bff/jobs?*");
    await page.route("**/api/bff/jobs?*", async (route) => {
        const params = new URL(route.request().url()).searchParams;
        if (params.get("hotOnly") === "true" && params.get("city") === "Hà Nội") {
            await route.fulfill({ status: 503, json: { code: "SERVICE_UNAVAILABLE", message: "Unavailable" } });
        } else {
            await route.continue();
        }
    });
    await hot.getByRole("button", { name: "Hà Nội", exact: true }).click();
    await expect(hot.getByText("Chưa thể tải việc làm")).toBeVisible();
    await page.unroute("**/api/bff/jobs?*");
    await hot.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(hot.locator("article")).toHaveCount(1);
});
