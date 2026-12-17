import { ApiError } from "@/lib/api/errors";
import { jobApplicantStatusError } from "../job-applicant-messages";
import { canMoveInBulk, type Outcome, type Status, type StatusPlan } from "../bulk-status";
import type { JobApplicant } from "../types";
import { getJobApplicant, prepareStatusBatch } from "./recruiter-applications";

function failure(error: unknown): string {
    if (error instanceof ApiError) {
        if (error.code === "STALE_VERSION") return "Hồ sơ đã thay đổi. Cần tải lại trước khi thử lại.";
        if (error.status === 429) return "Quá nhiều yêu cầu. Vui lòng đợi trước khi thử lại.";
        if (error.status === 404) return "Không tìm thấy hồ sơ.";
        if (error.status === 422) return "Trạng thái hoặc phiên bản hồ sơ không hợp lệ.";
    }
    return jobApplicantStatusError(error);
}

async function processRows<T extends { row: JobApplicant }>(
    items: T[], action: (item: T) => Promise<Outcome>, signal: AbortSignal, report: (result: Outcome) => void,
    describeError = failure,
) {
    let next = 0;
    let stopped = "";
    async function worker() {
        while (next < items.length && !signal.aborted) {
            const item = items[next++];
            if (stopped) {
                report({ row: item.row, error: stopped, skipped: true });
                continue;
            }
            try {
                report(await action(item));
            } catch (error) {
                const message = describeError(error);
                if (error instanceof ApiError && [401, 403, 429, 503].includes(error.status)) stopped = message;
                report({ row: item.row, error: message });
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
}

export async function runStatusBatch(plan: StatusPlan, signal: AbortSignal, report: (result: Outcome) => void) {
    if (!plan.length || plan.length > 50 || new Set(plan.map(p => p.row.id)).size !== plan.length ||
        plan.some(({ row, values }) => !canMoveInBulk(row.status, values.status) ||
            !values.note.trim() || values.note.length > 2000 || values.version !== row.version)) {
        throw new Error("Invalid status batch");
    }
    const write = await prepareStatusBatch();
    await processRows(plan, async ({ row, values }) => {
        const updated = await write({ id: row.id, values });
        return { row: { ...row, ...updated } };
    }, signal, report, error => {
        if (plan[0].values.status === "offered" && error instanceof ApiError && error.code === "CONFLICT") {
            return "Chưa gửi được đề nghị. Hãy kiểm tra trạng thái hồ sơ và kết quả phỏng vấn đạt.";
        }
        return failure(error);
    });
}

// Refresh only on explicit request. A timeout may hide an already committed write.
export async function reviewFailures(results: Outcome[], target: Status, signal: AbortSignal) {
    const eligible: JobApplicant[] = [];
    const excluded: Outcome[] = [];
    await processRows(results.filter(result => result.error), async ({ row }) => {
        const current = await getJobApplicant(row.id, signal);
        if (current.id !== row.id || current.version < row.version) throw new Error("Outdated application");
        return { row: { ...row, ...current } };
    }, signal, result => {
        if (result.error) excluded.push(result);
        else if (canMoveInBulk(result.row.status, target)) eligible.push(result.row);
        else excluded.push({ ...result, error: result.row.status === target ? "Đã ở trạng thái đích." : "Không còn đủ điều kiện." });
    });
    return { eligible, excluded };
}
