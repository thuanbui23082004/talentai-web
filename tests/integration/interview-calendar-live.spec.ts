import { expect, test } from "@playwright/test";

// Read-only. Use an existing interview and a frontend connected to the real services.
test("recruiter calendar loads identities for scheduled jobs and opens interview history", async ({ page, baseURL }) => {
    const { QA_RECRUITER_EMAIL: email, QA_PASSWORD: password, QA_INTERVIEW_ID: id } = process.env;
    test.skip(!email || !password || !id, "Set QA_RECRUITER_EMAIL, QA_PASSWORD and QA_INTERVIEW_ID");
    const login = await page.request.post("/api/bff/auth/login", {
        headers: { Origin: new URL(baseURL!).origin },
        data: { role: "recruiter", email, password },
    });
    expect(login.status()).toBe(200);
    const detail = await page.request.get("/api/bff/recruiter/interviews/" + id);
    expect(detail.status()).toBe(200);
    const { jobId, startTime, version } = await detail.json();
    expect(jobId).toBeTruthy();
    const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(startTime));
    const legacy: string[] = [];
    page.on("request", request => {
        if (new URL(request.url()).pathname === "/api/bff/recruiter/applications") legacy.push(request.method());
    });
    const identities = page.waitForResponse(response =>
        new URL(response.url()).pathname === "/api/bff/recruiter/jobs/" + jobId + "/applications",
        { timeout: 90_000 });
    await page.goto("/recruiter/interviews?view=agenda&date=" + date);
    expect((await identities).status()).toBe(200);
    expect(legacy).toEqual([]);
    await expect(page.locator(".iw-appointment").first()).toBeVisible();
    const history = page.waitForResponse(async response => {
        if (!response.ok() || new URL(response.url()).pathname !== "/api/bff/recruiter/interviews/" + id + "/history") return false;
        const { items } = await response.json();
        return items.some((entry: { after?: { version: number } }) => entry.after && entry.after.version >= version);
    }, { timeout: 60_000 });
    await page.goto("/recruiter/interviews/" + id);
    await page.getByRole("tab", { name: "Lịch sử", exact: true }).click();
    const { items } = await (await history).json();
    await expect(page.locator(".iw-history-entry")).toHaveCount(items.length);
});
