"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { recruiterApplicationKeys as keys } from "../query-keys";
import { reconcileJobApplicant } from "../job-pipeline-view";
import { reviewFailures, runStatusBatch } from "../services/bulk-status";
import type { Outcome, Status, StatusPlan } from "../bulk-status";
import type { JobApplicant } from "../types";

export function useBulkStatus(userId: string) {
    const client = useQueryClient();
    const active = useRef<AbortController | null>(null);
    const [busy, setBusy] = useState<"saving" | "checking" | null>(null);
    const [results, setResults] = useState<Outcome[]>([]);
    const [error, setError] = useState("");
    useEffect(() => () => active.current?.abort(), []);

    async function run(plan: StatusPlan) {
        if (active.current) return;
        const controller = active.current = new AbortController();
        setBusy("saving");
        setResults([]);
        setError("");
        const updates = new Map<string, JobApplicant>();
        try {
            await runStatusBatch(plan, controller.signal, result => {
                if (!result.error) updates.set(result.row.id, result.row);
                setResults(previous => [...previous, result]);
            });
            if (controller.signal.aborted) return;
            const jobs = new Set(plan.map(item => item.row.jobId));
            const ids = new Set(plan.map(item => item.row.id));
            for (const row of updates.values()) {
                client.setQueryData<JobApplicant>(keys.jobApplicant(userId, row.id), old => reconcileJobApplicant(old, row));
            }
            for (const job of jobs) {
                client.setQueryData<JobApplicant[]>(keys.jobPipeline(userId, job), old => old?.map(row =>
                    reconcileJobApplicant(row, updates.get(row.id) ?? row)));
            }
            // Replaying every infinite page would fetch every job again. Apply confirmed
            // updates to those pages locally and only refetch the active single-job page.
            const across = [...keys.all, "across-jobs", userId];
            for (const [key, data] of client.getQueriesData<{ pages: { items: JobApplicant[] }[] }>({ queryKey: across })) {
                if (!data) continue;
                const status = key[3];
                client.setQueryData(key, {
                    ...data,
                    pages: data.pages.map(page => ({
                        ...page,
                        items: page.items.map(row => reconcileJobApplicant(row, updates.get(row.id) ?? row))
                            .filter(row => !status || row.status === status),
                    })),
                }, { updatedAt: 0 });
            }
            await client.invalidateQueries({ predicate: ({ queryKey: [key, owner, id] }) =>
                (key === keys.all[0] && owner !== "across-jobs") || (owner === userId && typeof id === "string" && (
                    (key === "recruiter-job-application" && ids.has(id)) ||
                    ((key === "recruiter-job-pipeline" || key === "recruiter-job-applicants") && jobs.has(id))
                )) });
        } catch {
            setError("Chưa thể bắt đầu cập nhật. Hãy kiểm tra kết nối và phiên đăng nhập rồi thử lại.");
        } finally {
            active.current = null;
            setBusy(null);
        }
    }

    async function recheck(target: Status) {
        if (active.current) return;
        const controller = active.current = new AbortController();
        setBusy("checking");
        setError("");
        try {
            const review = await reviewFailures(results, target, controller.signal);
            if (controller.signal.aborted) return;
            if (!review.eligible.length) {
                setError("Không có hồ sơ nào đủ điều kiện thử lại. " + (review.excluded[0]?.error ?? ""));
            } else return review;
        } finally {
            active.current = null;
            setBusy(null);
        }
    }
    return { run, recheck, busy, results, error, reset: () => { setResults([]); setError(""); } };
}
