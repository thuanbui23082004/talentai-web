import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { createSessionFetch } from "@/lib/api/session-fetch";
import { statusPlan, type Outcome } from "@/features/applications/bulk-status";
import { getRejectionTemplates } from "@/features/applications/job-applicant-messages";
import { reviewFailures, runStatusBatch } from "@/features/applications/services/bulk-status";
import type { JobApplicant } from "@/features/applications/types";
import example from "../../contracts/examples/job-applicants.json";

const api = vi.hoisted(() => ({ prepare: vi.fn(), read: vi.fn() }));
vi.mock("@/features/applications/services/recruiter-applications", () => ({
    prepareStatusBatch: api.prepare, getJobApplicant: api.read,
}));

function row(version: number, status: JobApplicant["status"] = "submitted"): JobApplicant {
    return { ...example.items[0], id: crypto.randomUUID(), jobId: crypto.randomUUID(), jobTitle: "Job " + version, status, version };
}

afterEach(() => vi.resetAllMocks());

describe("bulk application status", () => {
    it("preserves applications from the same person, excludes invalid transitions and fills each position", () => {
        const a = row(1), b = row(2, "reviewing");
        const rows = [a, a, b, row(3, "hired"), row(4, "withdrawn"), row(5, "rejected")];
        const plan = statusPlan(rows, "rejected", getRejectionTemplates("{vi_tri}")[0].message);
        expect(plan.map(x => x.row.id)).toEqual([a.id, b.id]);
        expect(plan[0].values.note).toContain("Job 1");
        expect(plan[1].values.note).toContain("Job 2");
        expect(statusPlan(rows, "shortlisted", "ok").map(x => x.row)).toEqual([b]);
        expect(statusPlan([row(0, "shortlisted")], "interview_scheduled", "ok")).toEqual([]);
    });

    it("rejects invalid batches before preparing a session", async () => {
        for (const plan of [statusPlan([row(0)], "reviewing", "  "), statusPlan([row(1)], "rejected", "x".repeat(2001)),
            statusPlan(Array.from({ length: 51 }, () => row(0)), "reviewing", "Hi")]) {
            await expect(runStatusBatch(plan, new AbortController().signal, vi.fn())).rejects.toThrow();
        }
        expect(api.prepare).not.toHaveBeenCalled();
    });

    it("sends each version once with at most three concurrent requests and records partial failure without polling", async () => {
        const plan = statusPlan(Array.from({ length: 10 }, (_, i) => row(i)), "rejected", "Thank you");
        let active = 0, peak = 0;
        const write = vi.fn(async ({ values }: { values: { version: number } }) => {
            peak = Math.max(peak, ++active);
            await Promise.resolve();
            active--;
            if (values.version === 3) throw new ApiError("Conflict", 409, "STALE_VERSION");
            return { ...plan[values.version].row, status: "rejected", version: values.version + 1 };
        });
        api.prepare.mockResolvedValue(write);
        const results: Outcome[] = [];
        await runStatusBatch(plan, new AbortController().signal, outcome => results.push(outcome));
        expect(api.prepare).toHaveBeenCalledOnce();
        expect(api.read).not.toHaveBeenCalled();
        expect(peak).toBe(3);
        expect(write.mock.calls.map(([input]) => input)).toEqual(plan.map(({ row, values }) => ({ id: row.id, values })));
        expect(results).toHaveLength(10);
        expect(results.filter(o => o.error).map(o => o.row.id)).toEqual([plan[3].row.id]);
        api.read.mockResolvedValue({ ...plan[3].row, version: 9 });
        const review = await reviewFailures(results, "rejected", new AbortController().signal);
        expect(api.read).toHaveBeenCalledOnce();
        expect(review.eligible.map(r => r.version)).toEqual([9]);
        expect(write).toHaveBeenCalledTimes(10);
    });

    it("stops dispatching on rate limits and avoids resending a write that already succeeded", async () => {
        const write = vi.fn().mockRejectedValue(new ApiError("Too many requests", 429));
        api.prepare.mockResolvedValue(write);
        const plan = statusPlan(Array.from({ length: 8 }, () => row(0)), "reviewing", "Thanks");
        const results: Outcome[] = [];
        await runStatusBatch(plan, new AbortController().signal, outcome => results.push(outcome));
        expect(write).toHaveBeenCalledTimes(3);
        expect(results.filter(o => o.skipped)).toHaveLength(5);
        api.read.mockImplementation(async id => ({ ...row(1, "reviewing"), id }));
        const check = await reviewFailures(results, "reviewing", new AbortController().signal);
        expect(check.eligible).toHaveLength(0);
        expect(write).toHaveBeenCalledTimes(3);
    });

    it("uses the batch token only for that batch", async () => {
        const network = vi.fn(async (input: RequestInfo | URL) => {
            const request = new Request(input);
            if (request.method === "GET") return Response.json({ csrfToken: "fresh" });
            return Response.json({ token: request.headers.get("X-CSRF-Token") });
        });
        const session = createSessionFetch({ fetch: network });
        const batch = session.withCsrf("batch");
        const request = () => new Request("http://localhost/api/bff/recruiter/job-applications/1/status", { method: "PATCH" });
        for (let i = 0; i < 3; i++) expect(await (await batch(request())).json()).toEqual({ token: "batch" });
        expect(network).toHaveBeenCalledTimes(3);
        expect(await (await session.fetch(request())).json()).toEqual({ token: "fresh" });
        expect(network).toHaveBeenCalledTimes(5);
    });
});
