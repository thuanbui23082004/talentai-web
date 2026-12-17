import { JOB_APPLICANT_TRANSITIONS } from "@/lib/api/job-applicant-transitions";
import type { JobApplicant } from "./types";

export type Status = JobApplicant["status"];
export const BULK_TARGETS = ["reviewing", "shortlisted", "offered", "hired", "rejected"] as const;
export const POSITION = "{vi_tri}";

export function canMoveInBulk(from: Status, to?: Status) {
    return BULK_TARGETS.some(target => (!to || target === to) && JOB_APPLICANT_TRANSITIONS[from].includes(target));
}

export function statusPlan(rows: JobApplicant[], target: Status, text: string) {
    const unique = [...new Map(rows.map(row => [row.id, row])).values()];
    return unique.filter(row => canMoveInBulk(row.status, target)).map(row => ({
        row,
        values: {
            status: target,
            version: row.version,
            note: text.trim().replaceAll(POSITION, () => row.jobTitle?.trim() || "này"),
        },
    }));
}

export type StatusPlan = ReturnType<typeof statusPlan>;
export type Outcome = { row: JobApplicant; error?: string; skipped?: boolean };
