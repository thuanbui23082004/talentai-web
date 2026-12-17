import type { PostingStatus } from "@/lib/jobs/recruiter-filters";

export function canPublishJob(status: string, postingStatus?: PostingStatus) {
    return status === "draft" || postingStatus === "PENDING_REVIEW" || postingStatus === "REJECTED";
}

export type JobStatusAction = "pause" | "reopen" | "close";
export function canChangeJobStatus(status: string, action: JobStatusAction, postingStatus?: PostingStatus) {
    return action === "pause"
        ? status === "open"
        : action === "reopen"
          ? status === "paused" || (status === "closed" && !postingStatus)
          : ["open", "paused"].includes(status);
}
