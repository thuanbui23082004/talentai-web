import { expect, test } from "@playwright/test";

test("recruiter bell and open popup follow a read in another tab", async ({ context, page, baseURL }) => {
    const { QA_RECRUITER_EMAIL: email, QA_PASSWORD: password, QA_RECRUITER_NOTIFICATION_ID: id } = process.env;
    test.skip(!email || !password || !id, "Requires a designated unread QA interview response");
    const login = await context.request.post("/api/bff/auth/login", {
        headers: { Origin: new URL(baseURL!).origin },
        data: { role: "recruiter", email, password },
    });
    expect(login.status()).toBe(200);
    const list = await context.request.get("/api/bff/notifications?page=1&pageSize=5");
    expect(list.status()).toBe(200);
    const { items, unreadCount } = await list.json();
    const index = items.findIndex((item: { id: string; isRead: boolean; type: string }) =>
        item.id === id && !item.isRead && item.type === "interview_response");
    expect(index).toBeGreaterThanOrEqual(0);
    const other = await context.newPage();
    const popup = (tab: typeof page) => tab.getByRole("dialog", { name: "Thông báo", exact: true });
    for (const tab of [page, other]) {
        await tab.goto("/recruiter/dashboard");
        await tab.locator(".notification-bell:visible").first().click();
        await expect(popup(tab).locator("li").nth(index)).toContainText("Chưa đọc");
    }
    const saved = page.waitForResponse(res => res.url().endsWith("/notifications/" + id + "/read"));
    await popup(page).locator("li").nth(index).getByRole("link").click();
    expect((await saved).status()).toBe(200);
    await expect(page).toHaveURL(new URL("/recruiter/interviews/" + items[index].data.interviewId, baseURL).href);
    await expect(popup(other).locator("li").nth(index)).not.toContainText("Chưa đọc", { timeout: 12_000 });
    await expect(popup(other)).toContainText(unreadCount === 1 ? "Cập nhật mới nhất" : `Bạn có ${unreadCount - 1} thông báo chưa đọc`);
});

// Opt in with an unread notification created specifically for this QA run.
test("reading a QA notification updates the other tab and persists across reload", async ({ context, page, baseURL }) => {
    const { QA_CANDIDATE_EMAIL: email, QA_PASSWORD: password, QA_UNREAD_NOTIFICATION_ID: id } = process.env;
    test.skip(!email || !password || !id, "Requires a private QA mailbox and a designated unread notification");
    const login = await context.request.post("/api/bff/auth/login", {
        headers: { Origin: new URL(baseURL!).origin },
        data: { role: "candidate", email, password },
    });
    expect(login.status()).toBe(200);
    const unread = await context.request.get("/api/bff/notifications?page=1&pageSize=10&isRead=false");
    expect(unread.status()).toBe(200);
    const { items, unreadCount } = await unread.json();
    expect(items.some((item: { id: string }) => item.id === id)).toBe(true);
    const second = await context.newPage();
    const badge = (tab: typeof page) => tab.locator(".notification-bell:visible .notification-bell__badge").first();
    const label = (n: number) => n > 99 ? "99+" : String(n);
    const requests: string[] = [];
    page.on("request", req => {
        if (req.method() === "PATCH" && req.url().endsWith("/notifications/" + id + "/read")) requests.push("read");
    });
    for (const tab of [page, second]) {
        await tab.goto("/candidate/notifications");
        await expect(badge(tab)).toHaveText(label(unreadCount));
        await tab.getByRole("button", { name: /^Chưa đọc/ }).first().click();
        await expect(tab.locator(".notifications-list [id='notification-" + id + "']")).toBeVisible();
    }
    const row = ".notifications-list [id='notification-" + id + "']";
    const saved = page.waitForResponse(response => response.url().endsWith("/notifications/" + id + "/read"));
    await page.locator(row).click();
    expect((await saved).status()).toBe(200);
    await expect(second.locator(row)).toHaveCount(0, { timeout: 12_000 });
    await expect(page.locator(".notification-detail-meta")).toContainText("Đã đọc");
    for (const tab of [page, second]) {
        if (unreadCount === 1) await expect(badge(tab)).toHaveCount(0);
        else await expect(badge(tab)).toHaveText(label(unreadCount - 1));
    }
    await second.reload();
    await expect(second.locator(row)).toContainText("Đã đọc");
    const count = await context.request.get("/api/bff/notifications/unread-count");
    expect((await count.json()).count).toBe(unreadCount - 1);
    expect(requests).toHaveLength(1);
});
