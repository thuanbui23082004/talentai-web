import { expect, test } from "./interview-fixture";
import example from "../../contracts/examples/job-applicants.json";
import { mockJobs } from "../../src/mocks/fixtures/recruiter-jobs";

test("bulk status previews every application and retries only the refreshed conflict", async ({ page }) => {
    const jobs = mockJobs.slice(0, 2).map(job => ({ ...job, status: "open", applicationDeadline: "2099-01-01" }));
    const rows = Array.from({ length: 5 }, (_, i) => ({
        ...example.items[0], id: crypto.randomUUID(), jobId: jobs[i % 2].id, jobTitle: "Job " + i,
        status: i === 4 ? "withdrawn" : "submitted", version: i,
    }));
    await page.route("**/api/bff/recruiter/jobs**", route => {
        const path = new URL(route.request().url()).pathname;
        if (!path.endsWith("/applications") && !path.endsWith("/jobs")) return route.continue();
        const items = path.endsWith("/applications") ? rows.filter(row => path.includes(row.jobId)) : jobs;
        return route.fulfill({ json: { items, meta: { page: 1, pageSize: 9, totalPages: 1, totalItems: items.length } } });
    });
    const writes: { id: string; version: number; note: string; status: string }[] = [];
    await page.route("**/api/bff/recruiter/job-applications/*/status", route => {
        const id = route.request().url().split("/").at(-2)!;
        const body = route.request().postDataJSON();
        writes.push({ id, ...body });
        if (id === rows[0].id && body.version === 0) {
            return route.fulfill({ status: 409, json: { error: { code: "STALE_VERSION" } } });
        }
        return route.fulfill({ json: { ...rows.find(row => row.id === id), ...body, version: body.version + 1 } });
    });
    await page.route("**/api/bff/recruiter/job-applications/" + rows[0].id, route =>
        route.fulfill({ json: { ...rows[0], version: 8 } }));
    await page.goto("/recruiter/candidates?jobId=all");
    await page.getByRole("button", { name: "Chuyển trạng thái hàng loạt" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("checkbox", { name: /Job 4/ })).toBeDisabled();
    await dialog.getByRole("checkbox", { name: "Chọn tất cả đang hiển thị" }).check();
    await expect(dialog).toContainText("Đã chọn 4/50");
    const click = (name: RegExp) => dialog.getByRole("button", { name }).click();
    await click(/Tiếp tục/);
    await dialog.getByLabel("Trạng thái mới").selectOption("rejected");
    await dialog.getByLabel("Mẫu lý do từ chối").selectOption({ label: "Chưa phù hợp với vị trí này" });
    await click(/Xem trước/);
    await expect(dialog.locator("details")).toHaveCount(4);
    expect(writes).toHaveLength(0);
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await click(/Xác nhận chuyển 4 hồ sơ/);
    await expect(dialog).toContainText("Thành công 3");
    await expect(dialog).toContainText("Thất bại 1");
    for (const row of rows.slice(0, 4)) expect(writes).toContainEqual({
        id: row.id, version: row.version, status: "rejected", note: expect.stringContaining(row.jobTitle),
    });
    await click(/Kiểm tra lại 1 hồ sơ/);
    await click(/Xem trước/);
    expect(writes).toHaveLength(4);
    await click(/Xác nhận chuyển 1 hồ sơ/);
    await expect(dialog).toContainText("Thành công 1");
    expect(writes).toHaveLength(5);
    expect(writes[4]).toMatchObject({ id: rows[0].id, version: 8 });
});
