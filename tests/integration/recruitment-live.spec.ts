import { expect, test } from "@playwright/test";

// Run against an existing QA application. No creation, invitation or status changes.
const { QA_RECRUITER_EMAIL, QA_CANDIDATE_EMAIL, QA_PASSWORD, QA_APPLICATION_ID, QA_APPLICATION_STATUS } = process.env;

test("candidate history, recruiter pipeline and direct link agree on the application", async ({ browser, baseURL }) => {
    test.skip(!QA_RECRUITER_EMAIL || !QA_CANDIDATE_EMAIL || !QA_PASSWORD || !QA_APPLICATION_ID || !QA_APPLICATION_STATUS,
        "Provide QA credentials and an existing application on the real backend");
    const candidate = await browser.newContext({ baseURL });
    const recruiter = await browser.newContext({ baseURL });
    try {
        for (const [context, role, email] of [
            [candidate, "candidate", QA_CANDIDATE_EMAIL],
            [recruiter, "recruiter", QA_RECRUITER_EMAIL],
        ] as const) {
            const login = await context.request.post("/api/bff/auth/login", {
                headers: { Origin: new URL(baseURL!).origin },
                data: { role, email, password: QA_PASSWORD },
            });
            expect(login.status()).toBe(200);
        }
        const tracking = "/api/bff/candidate/application-tracking/" + QA_APPLICATION_ID;
        const detail = "/api/bff/recruiter/job-applications/" + QA_APPLICATION_ID;
        const application = await candidate.request.get(tracking);
        expect(application.status()).toBe(200);
        const { id, jobId, status, version } = await application.json();
        expect(id).toBe(QA_APPLICATION_ID);
        expect(status).toBe(QA_APPLICATION_STATUS);
        const history = await candidate.request.get(tracking + "/history");
        expect(history.status()).toBe(200);
        expect((await history.json()).some((event: { status: string }) => event.status === status)).toBe(true);
        const page = await recruiter.newPage();
        const response = page.waitForResponse(res => new URL(res.url()).pathname === detail);
        await page.goto("/recruiter/candidates/" + id);
        const result = await response;
        expect(result.status()).toBe(200);
        const item = await result.json();
        expect([item.id, item.jobId, item.status, item.version]).toEqual([id, jobId, status, version]);
        await page.goto("/recruiter/candidates/pipeline?jobId=" + jobId);
        await expect(page.locator('[data-application-id="' + id + '"]')).toBeVisible();
    } finally {
        await Promise.all([candidate.close(), recruiter.close()]);
    }
});
