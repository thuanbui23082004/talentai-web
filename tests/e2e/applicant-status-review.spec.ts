import { test, expect } from "./interview-fixture";
import example from "../../contracts/examples/job-applicants.json";

for (const [from, to, label] of [
    ["submitted", "rejected", "Đã từ chối"],
    ["interview_scheduled", "offered", "Đã gửi đề nghị"],
    ["offered", "hired", "Đã tuyển dụng"],
] as const) {
    test(`feedback before ${to} can be edited or cancelled without a write`, async ({ page }, info) => {
        const applicant = { ...example.items[0], status: from, version: 4 };
        const writes: unknown[] = [];
        await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}`, route => route.fulfill({ json: applicant }));
        await page.route(`**/api/bff/recruiter/job-applications/${applicant.id}/status`, route => {
            writes.push(route.request().postDataJSON());
            return route.fulfill({ json: { ...applicant, status: to, version: 5 } });
        });
        await page.goto(`/recruiter/candidates/${applicant.id}`);
        async function open() {
            await page.getByRole("combobox", { name: "Chuyển trạng thái hồ sơ" }).click();
            await page.getByRole("option", { name: label, exact: true }).click();
        }
        await open();
        const dialog = page.getByRole("dialog");
        const field = dialog.getByLabel("Phản hồi cho ứng viên");
        const preview = dialog.getByRole("button", { name: "Xem trước", exact: true });
        await expect(dialog.getByRole("button", { name: "Xác nhận chuyển" })).toHaveCount(0);
        await field.fill("   ");
        await expect(preview).toBeDisabled();
        if (to === "rejected") {
            const templates = dialog.getByRole("combobox");
            await templates.selectOption({ label: "Kinh nghiệm" });
            await expect(field).toHaveValue(/kinh nghiệm trực tiếp/);
            const general = "Chưa phù hợp với vị trí này";
            await templates.selectOption({ label: general });
            await expect(templates.locator("option:checked")).toHaveText(general);
            const message = await field.inputValue();
            expect(message).toContain(applicant.jobTitle);
            expect(message).toContain("chưa thật sự phù hợp");
            await preview.click();
            await expect(dialog.getByRole("region", { name: "Nội dung phản hồi" })).toContainText(message);
            await dialog.getByRole("button", { name: "Chỉnh sửa" }).click();
            await expect(field).toHaveValue(message);
            await expect(templates.locator("option:checked")).toHaveText(general);
        } else await field.fill("Phản hồi ban đầu");
        await preview.click();
        await dialog.getByRole("button", { name: "Hủy" }).click();
        expect(writes).toHaveLength(0);
        await open();
        await field.fill("Nội dung ban đầu");
        await preview.click();
        await dialog.getByRole("button", { name: "Chỉnh sửa" }).click();
        await expect(field).toHaveValue("Nội dung ban đầu");
        const note = "Cảm ơn bạn đã ứng tuyển.\nChúc bạn thành công!";
        await field.fill(note);
        await preview.click();
        await expect(dialog.getByRole("region", { name: "Nội dung phản hồi" })).toContainText(note);
        expect(writes).toHaveLength(0);
        if (to === "rejected") {
            await page.setViewportSize({ width: 375, height: 812 });
            await dialog.screenshot({ path: info.outputPath("review.png") });
            expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        }
        await dialog.getByRole("button", { name: "Xác nhận chuyển" }).click();
        await expect(page.locator(".candidate-current-round")).toContainText(label);
        expect(writes).toEqual([{ status: to, version: 4, note }]);
    });
}
