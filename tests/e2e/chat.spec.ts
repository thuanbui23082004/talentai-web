import { expect, test, type Page } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";
import example from "../../contracts/examples/job-applicants.json";
import { mockJobs } from "../../src/mocks/fixtures/recruiter-jobs";
import { mockApplications } from "../../src/mocks/fixtures/applications";
import { mockRecruiterAccount } from "../../src/mocks/fixtures/recruiter-account";

const app = mockApplications[1];
let stop: () => Promise<void>;
test.beforeAll(async () => {
    stop = await startSubscriptionAuthServer({ identities: {
        "recruiter@example.test": { role: "RECRUITER", id: mockRecruiterAccount.id, name: "Minh An" },
        "candidate@example.test": { role: "CANDIDATE", id: app.candidate.id, name: app.candidate.fullName },
        "linh@example.test": { role: "CANDIDATE", id: mockApplications[2].candidate.id, name: mockApplications[2].candidate.fullName },
    } });
});
test.afterAll(async () => { await stop?.(); });
test.setTimeout(100_000);

async function login(page: Page, role: "candidate" | "recruiter", email = role + "@example.test") {
    const result = await page.request.post("/api/bff/auth/login", {
        data: { email, password: "TalentAI2026!", role },
    });
    expect(result.ok()).toBeTruthy();
}

const field = (page: Page) => page.getByRole("textbox", { name: "Nội dung tin nhắn" });
const messages = (page: Page) => page.getByRole("log", { name: "Lịch sử tin nhắn" });
async function send(page: Page, text: string) {
    await field(page).fill(text);
    await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
}

test("recruiter starts from an application, candidate replies live on mobile and reads sync both ways", async ({ browser, page }, info) => {
    const mobile = await browser.newPage({ viewport: { width: 375, height: 812 } });
    try {
        await login(page, "recruiter");
        await login(mobile, "candidate");
        await mobile.goto("/candidate/messages");
        await expect(mobile.getByText("Chưa có hội thoại")).toBeVisible();
        await page.goto(`/recruiter/candidates/${app.id}?from=job`);
        await page.getByRole("button", { name: "Nhắn tin", exact: true }).click();
        await expect(page.getByRole("dialog")).toContainText(app.candidate.fullName);
        await send(page, "Chào bạn, bạn có thể trao đổi vào sáng mai không?");
        await expect(messages(page)).toContainText("Chào bạn");
        const badge = mobile.getByRole("link", { name: "Tin nhắn", exact: true });
        await expect(badge).toHaveText("1");
        await send(page, "Bên mình có lịch trống lúc 9 giờ.");
        await expect(messages(page)).toContainText("9 giờ");
        await send(page, "Bạn có thể chọn giờ khác nếu bận nhé.");
        await expect(page.getByText(/Đã gửi 3 tin nhắn/)).toBeVisible();
        await expect(field(page)).toHaveCount(0);
        await expect(badge).toHaveText("3");
        await mobile.getByRole("complementary", { name: "Danh sách hội thoại" }).getByRole("link").first().click();
        await expect(messages(mobile)).toContainText("9 giờ");
        await expect(badge).toHaveText("");
        await expect(messages(page)).toContainText("Đã xem");
        await send(mobile, "Dạ em xác nhận 9 giờ sáng mai ạ.");
        await expect(messages(page)).toContainText("Dạ em xác nhận");
        await expect(messages(mobile)).toContainText("Đã xem");
        await expect(field(page)).toBeEnabled();
        for (const [screen, name] of [[page, "desktop"], [mobile, "mobile"]] as const) {
            expect(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
            await expect(field(screen)).toBeInViewport();
            await screen.screenshot({ path: info.outputPath(name + ".png") });
        }
        await mobile.getByRole("link", { name: "Quay lại danh sách" }).click();
        await expect(mobile.getByRole("complementary", { name: "Danh sách hội thoại" })).toBeVisible();
    } finally { await mobile.close(); }
});

test("loads older messages, keeps retry id, prevents duplicate sends and only locks withdrawn applications", async ({ page }, info) => {
    await login(page, "recruiter");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/recruiter/messages");
    await page.getByRole("link", { name: /Mai An.*Senior Software/ }).click();
    await expect(messages(page).locator("time")).toHaveCount(30);
    await page.getByRole("button", { name: "Tải tin cũ hơn" }).click();
    await expect(messages(page).locator("time")).toHaveCount(36);
    const ids: string[] = [];
    await page.route("**/conversations/chat-1/messages", async route => {
        if (route.request().method() !== "POST") return route.continue();
        ids.push(route.request().postDataJSON().clientMessageId);
        const response = await route.fetch();
        if (ids.length === 1) return route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } });
        await route.fulfill({ response });
    });
    await send(page, "Kiểm tra gửi lại");
    await expect(field(page)).toHaveValue("Kiểm tra gửi lại");
    await page.getByRole("button", { name: "Gửi lại", exact: true }).click();
    await expect(field(page)).toHaveValue("");
    expect(ids).toEqual([expect.any(String), ids[0]]);
    await expect(messages(page).getByText("Kiểm tra gửi lại", { exact: true })).toHaveCount(1);
    await page.screenshot({ path: info.outputPath("history.png") });
    await page.getByRole("link", { name: /Gia Huy/ }).click();
    await expect(field(page)).toBeEnabled();
    await send(page, "Bên mình có vị trí mới phù hợp với bạn.");
    await expect(messages(page)).toContainText("Bên mình có vị trí mới phù hợp với bạn.");
    await page.getByRole("link", { name: /Thanh Sơn/ }).click();
    await expect(page.getByText(/Hội thoại đã đóng/)).toBeVisible();
    await expect(field(page)).toHaveCount(0);
});

test("interview card syncs responses, changed location and cancellation across both roles", async ({ browser, page }, info) => {
    const mobile = await browser.newPage({ viewport: { width: 360, height: 800 } });
    const card = (screen: Page) => messages(screen).getByRole("article", { name: "Lịch phỏng vấn" });
    try {
        for (const screen of [page, mobile]) await screen.clock.setFixedTime(new Date("2026-12-12T03:00:00Z"));
        await login(page, "recruiter");
        await login(mobile, "candidate", "linh@example.test");
        await page.goto("/recruiter/messages?id=chat-3");
        await mobile.goto("/candidate/messages?id=chat-3");
        await expect(card(page)).toContainText("10:30 – 11:30");
        await expect(card(mobile)).toContainText("60 phút");
        await expect(card(mobile).getByRole("link", { name: "Trực tuyến" })).toHaveAttribute("href", "https://meet.google.com/example-room");
        await expect(card(mobile).getByText("Hủy lịch")).toHaveCount(0);
        await mobile.screenshot({ path: info.outputPath("invite.png") });
        const details = "**/api/bff/candidate/interviews/91000000-0000-4000-8000-000000000001";
        await mobile.route(details, async route => {
            const response = await route.fetch();
            await route.fulfill({ response, json: { ...await response.json(), invitationRevision: 2 } });
        }, { times: 1 });
        await card(mobile).getByText("Xác nhận", { exact: true }).click();
        await expect(mobile.getByRole("dialog")).toContainText("Lịch đã thay đổi");
        await mobile.keyboard.press("Escape");
        await expect(mobile.getByRole("dialog")).toHaveCount(0);
        await card(mobile).getByText("Xác nhận", { exact: true }).click();
        await mobile.getByRole("button", { name: "Xác nhận tham gia", exact: true }).click();
        await expect(messages(page)).toContainText("Ứng viên đã xác nhận lịch phỏng vấn");
        await expect(card(page)).toContainText("Đã xác nhận");
        await expect(card(mobile).getByRole("button")).toHaveCount(0);
        await page.screenshot({ path: info.outputPath("accepted.png") });
        const review = await browser.newPage();
        await login(review, "recruiter");
        await review.clock.setFixedTime(new Date("2026-12-12T05:00:00Z"));
        await review.goto("/recruiter/messages?id=chat-3");
        await expect(card(review).getByRole("button")).toHaveCount(0);
        await card(review).getByRole("link", { name: "Đánh giá" }).click();
        await expect(review.getByRole("heading", { name: "Đánh giá sau phỏng vấn" })).toBeVisible();
        await review.close();

        await card(page).getByText("Đổi giờ").click();
        const form = page.getByRole("dialog").filter({ has: page.locator("#iw-round") });
        await form.getByRole("button", { name: "Trực tiếp" }).click();
        await form.locator("#iw-location").fill("Phòng số 2, 15 Lê Duẩn, Đà Nẵng");
        await form.getByRole("button", { name: "Lưu thay đổi" }).click();
        await expect(form).toHaveCount(0);
        await expect(messages(mobile)).toContainText("Đã cập nhật lịch phỏng vấn");
        await expect(card(mobile)).toHaveCount(1);
        await expect(card(mobile)).toContainText("Đà Nẵng");
        await expect(card(mobile)).toContainText("Chờ phản hồi");
        await expect(card(mobile).getByRole("link", { name: "Trực tuyến" })).toHaveCount(0);
        expect(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await mobile.screenshot({ path: info.outputPath("rescheduled.png") });
        await mobile.setViewportSize({ width: 320, height: 720 });
        expect(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(card(mobile).getByRole("button", { name: "Xác nhận" })).toBeInViewport();
        await card(mobile).getByText("Từ chối", { exact: true }).click();
        await mobile.getByRole("button", { name: "Gửi phản hồi", exact: true }).click();
        await expect(messages(page)).toContainText("Ứng viên đã từ chối lịch phỏng vấn");
        await expect(card(page)).toContainText("Đã từ chối");
        await card(page).getByText("Hủy lịch").click();
        await page.locator("#iw-cancel-reason").fill("Ứng viên bận.");
        await page.getByRole("button", { name: "Xác nhận hủy lịch" }).click();
        for (const screen of [page, mobile]) {
            await expect(messages(screen)).toContainText("Đã hủy lịch phỏng vấn");
            await expect(card(screen)).toContainText("Đã hủy");
            await expect(card(screen).getByRole("button")).toHaveCount(0);
        }
        await page.reload();
        await expect(card(page)).toContainText("Đã hủy");
        await page.screenshot({ path: info.outputPath("cancelled.png") });
    } finally { await mobile.close(); }
});

test("recovers from list errors and stream downtime, and still opens the mail inbox", async ({ page }) => {
    await login(page, "recruiter");
    let fail = true;
    await page.route("**/conversations/stream", route => fail ? route.fulfill({ status: 503, json: {} }) : route.continue());
    await page.route("**/conversations?*", route => fail ? route.fulfill({ status: 503, json: {} }) : route.continue());
    await page.goto("/recruiter/messages");
    await expect(page.getByText(/Chưa tải được danh sách/)).toBeVisible();
    await expect(page.getByText(/Mất kết nối trực tiếp/)).toBeVisible({ timeout: 10000 });
    fail = false;
    await page.getByRole("button", { name: "Thử lại", exact: true }).first().click();
    await expect(page.getByText(/Mất kết nối trực tiếp/)).toHaveCount(0, { timeout: 15000 });
    await expect(page.getByText("Mai An", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Hộp thư" }).click();
    await expect(page.locator(".mail-row")).toHaveCount(6);
});

test("mobile recruiter can retry history, write multiline text and reopen the existing conversation from the application", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await login(page, "recruiter");
    await page.goto("/recruiter/candidates/" + mockApplications[0].id + "?from=job");
    let release = () => {};
    const waiting = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/conversations/chat-1/messages", async route => {
        await waiting;
        await route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } });
    });
    await page.getByRole("button", { name: "Nhắn tin", exact: true }).click();
    await expect(page.getByText("Đang tải tin nhắn…").first()).toBeAttached();
    release();
    await expect(page.getByText("Chưa mở được hội thoại.")).toBeVisible();
    await page.unroute("**/conversations/chat-1/messages");
    await page.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(messages(page)).toBeVisible();
    await field(page).fill("   ");
    await expect(page.getByRole("button", { name: "Gửi tin nhắn" })).toBeDisabled();
    await field(page).fill("Chào bạn");
    await field(page).press("Shift+Enter");
    await field(page).pressSequentially("TalentAI");
    await expect(field(page)).toHaveValue("Chào bạn\nTalentAI");
    await field(page).press("Enter");
    await expect(messages(page)).toContainText("Chào bạn TalentAI");
    await expect(field(page)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("bulk chat selects by application, removes whole recipients and retries without changing the request", async ({ page }) => {
    await login(page, "recruiter");
    const jobs = mockJobs.slice(0, 2).map(job => ({ ...job, status: "open", applicationDeadline: "2099-01-01" }));
    const users = Array.from({ length: 7 }, () => crypto.randomUUID());
    const rows = Array.from({ length: 11 }, (_, index) => ({
        ...example.items[0], id: crypto.randomUUID(), jobId: jobs[index < 7 ? 0 : 1].id,
        applicantId: users[index % 7], fullName: "Ứng viên " + (index % 7 + 1),
        status: index === 10 ? "withdrawn" : index < 7 ? "rejected" : "reviewing",
    }));
    await page.route("**/api/bff/recruiter/jobs**", route => {
        const path = new URL(route.request().url()).pathname;
        if (!path.endsWith("/applications") && !path.endsWith("/jobs")) return route.continue();
        const status = new URL(route.request().url()).searchParams.get("status");
        const items = path.endsWith("/applications") ? rows.filter(app => path.includes(app.jobId) && (!status || app.status === status)) : jobs;
        return route.fulfill({ json: { items, meta: { page: 1, pageSize: 100, totalPages: 1, totalItems: items.length } } });
    });
    const attempts: unknown[] = [];
    await page.route("**/api/bff/conversations/bulk-messages", route => {
        const request = route.request().postDataJSON();
        attempts.push(request);
        if (attempts.length === 1) return route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE" } } });
        return route.fulfill({ json: {
            clientRequestId: request.clientRequestId, totalApplications: 8, totalCandidates: 6,
            duplicatesRemoved: 2, successCount: 5, failedCount: 1,
            results: rows.slice(1, 7).map((row, index) => ({ applicationId: row.id, candidateId: row.applicantId,
                ...(index === 0 ? { status: "FAILED", reason: "CHAT_BLOCKED" } :
                    { status: "SENT", conversationId: crypto.randomUUID(), messageId: crypto.randomUUID() }) })),
        } });
    });
    await page.goto("/recruiter/candidates?jobId=all");
    const launch = page.getByRole("button", { name: "Gửi tin nhắn hàng loạt" });
    await expect(page.getByRole("checkbox", { name: /^Chọn hồ sơ/ })).toHaveCount(0);
    await expect(page.locator(".applicant-bulk-bar")).toHaveCount(0);
    await launch.click();
    const dialog = page.getByRole("dialog");
    const compose = dialog.getByRole("button", { name: "Soạn tin nhắn" });
    await expect(compose).toBeDisabled();
    await expect(dialog.getByRole("combobox", { name: "Tin tuyển dụng" })).toContainText("Tất cả tin tuyển dụng");
    await expect(dialog.getByRole("combobox", { name: "Trạng thái hồ sơ" })).toContainText("Tất cả trạng thái");
    const boxes = dialog.getByRole("checkbox", { name: /^Chọn hồ sơ/ });
    await expect(boxes).toHaveCount(11);
    await expect(boxes.last()).toBeDisabled();
    await dialog.getByRole("combobox", { name: "Trạng thái hồ sơ" }).click();
    await page.getByRole("option", { name: "Đã từ chối", exact: true }).click();
    await expect(boxes).toHaveCount(7);
    await boxes.first().check();
    await dialog.getByRole("combobox", { name: "Trạng thái hồ sơ" }).click();
    await page.getByRole("option", { name: "Tất cả trạng thái", exact: true }).click();
    await expect(boxes).toHaveCount(11);
    await expect(boxes.first()).toBeChecked();
    await dialog.getByRole("checkbox", { name: "Chọn tất cả đang hiển thị" }).check();
    await expect(dialog).toContainText("Đã chọn 10/50 hồ sơ");
    await expect(dialog).toContainText("7 người nhận");
    await page.screenshot({ path: test.info().outputPath("recipient-picker.png") });
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(compose).toBeInViewport();
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({ path: test.info().outputPath("recipient-picker-mobile.png") });
    await compose.click();
    await field(page).fill("Bản nháp");
    await dialog.getByRole("button", { name: "Quay lại" }).click();
    await expect(dialog).toContainText("7 người nhận");
    await compose.click();
    await expect(field(page)).toHaveValue("Bản nháp");
    await dialog.getByRole("button", { name: "Bỏ Ứng viên 1 khỏi danh sách nhận" }).click();
    const submit = dialog.getByRole("button", { name: "Gửi cho 6 ứng viên" });
    await expect(submit).toBeEnabled();
    await field(page).clear();
    await expect(submit).toBeDisabled();
    await dialog.getByRole("combobox", { name: "Mẫu tin nhắn" }).click();
    await page.getByRole("option", { name: "Hẹn trao đổi" }).click();
    await expect(field(page)).toHaveValue(/{{candidateName}}/);
    await dialog.getByRole("combobox", { name: /Đính kèm tin tuyển dụng/ }).click();
    await page.getByRole("option", { name: jobs[0].title, exact: true }).click();
    await expect(dialog).toBeInViewport();
    await submit.click();
    await dialog.getByRole("button", { name: "Kiểm tra lại kết quả" }).click();
    await expect(dialog).toContainText("Ứng viên đã chặn doanh nghiệp");
    expect(attempts).toHaveLength(2);
    expect(attempts[1]).toEqual(attempts[0]);
    expect(attempts[0]).toMatchObject({ attachedJobId: jobs[0].id,
        applicationIds: rows.filter(row => row.status !== "withdrawn" && row.applicantId !== users[0]).map(row => row.id) });
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await launch.click();
    await expect(dialog).toContainText("Đã chọn 0/50 hồ sơ");
    await expect(compose).toBeDisabled();
});
