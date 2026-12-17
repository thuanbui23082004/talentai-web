import { expect, test } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

test("candidate reports search only on demand and submit once per selected target", async ({ page }, info) => {
    test.skip(process.env.SUBSCRIPTION_E2E_AUTH_STUB !== "1", "Uses an isolated candidate account and in-memory reports.");
    const stop = await startSubscriptionAuthServer({ role: "CANDIDATE", isolateAccounts: true });
    try {
        const login = await page.request.post("/api/bff/auth/login", {
            data: { email: "reports@example.test", password: "TalentAI123!", role: "candidate" },
        });
        expect(login.ok()).toBeTruthy();
        const searches: string[] = [];
        const writes: string[] = [];
        let reads = 0;
        const company = { id: "00000000-0000-4000-8000-000000000201", name: "Anx Technology" };
        const job = { id: "00000000-0000-4000-8000-000000000202", title: "Backend Developer", company };
        await page.route(/\/api\/bff\/(jobs|companies)\?/, route => {
            const url = new URL(route.request().url());
            searches.push(url.searchParams.get("q") ?? "");
            return route.fulfill({ json: {
                items: [url.pathname.endsWith("/jobs") ? job : company],
                meta: { page: 1, pageSize: 6, totalPages: 1, totalItems: 1 },
            } });
        });
        page.on("request", request => {
            const path = new URL(request.url()).pathname;
            if (path === "/api/bff/reports/my") reads++;
            if (request.method() === "POST" && path.startsWith("/api/bff/reports/")) writes.push(path);
        });
        await page.goto("/candidate/reports");
        await expect(page.getByText("Bạn chưa gửi báo cáo nào.")).toBeVisible();
        const dialog = page.getByRole("dialog", { name: "Tạo báo cáo vi phạm" });
        const send = dialog.getByRole("button", { name: "Gửi báo cáo" });
        const create = page.getByRole("button", { name: "Tạo báo cáo", exact: true });
        await create.click();
        await expect(send).toBeDisabled();
        const input = dialog.getByRole("textbox", { name: "Tìm tin tuyển dụng" });
        await input.pressSequentially("Backend");
        expect(searches).toEqual([]);
        await input.press("Enter");
        await dialog.getByText(job.title).click();
        await dialog.getByRole("button", { name: "Chọn lại" }).click();
        await input.fill("Backend");
        await input.press("Enter");
        await dialog.getByText(job.title).click();
        expect(searches).toEqual(["Backend"]);
        for (const [index, title] of [job.title, company.name].entries()) {
            if (index === 1) {
                await page.setViewportSize({ width: 375, height: 812 });
                await create.click();
                await dialog.getByRole("button", { name: "Công ty" }).click();
                const field = dialog.getByRole("textbox", { name: "Tìm công ty" });
                await field.fill("Anx");
                expect(searches).toHaveLength(1);
                await field.press("Enter");
                await dialog.getByText(company.name).click();
                expect(searches).toEqual(["Backend", "Anx"]);
            }
            await dialog.getByRole("combobox").selectOption("FAKE_INFO");
            await dialog.getByLabel("Mô tả vi phạm").fill("Thông tin tuyển dụng không chính xác.");
            expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
            await dialog.screenshot({ path: info.outputPath("report-" + index + ".png") });
            await send.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
            await expect(dialog).toBeHidden();
            await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
            expect(reads).toBe(index + 2);
        }
        expect(writes).toEqual(["/api/bff/reports/jobs", "/api/bff/reports/companies"]);
    } finally {
        await page.close();
        await stop();
    }
});
