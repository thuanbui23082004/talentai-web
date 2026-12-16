import type { components } from '@/lib/api/generated/schema';
import type { PostingStatus } from '@/lib/jobs/recruiter-filters';

const legacyStatuses = { draft: 'DRAFT', pending_review: 'PENDING_REVIEW', rejected: 'REJECTED', hidden: 'HIDDEN', open: 'ACTIVE', paused: 'PAUSED', closed: 'CLOSED' } as const;

export function setMockJobStatus(job: components['schemas']['RecruiterJob'], status: keyof typeof legacyStatuses | 'locked', now: string) {
    job.status = status;
    job.updatedAt = now;
    if (!job.posting) return;
    job.posting.version++;
    job.posting.updatedAt = now;
    job.posting.status = status === 'locked' ? 'HIDDEN' : legacyStatuses[status];
    if (status === 'open') {
        job.posting.publishedAt ??= now;
        delete job.posting.closedAt;
    }
    if (status === 'closed') job.posting.closedAt = now;
}

export function recruiterPostingStatus(job: components['schemas']['RecruiterJob']): PostingStatus | undefined {
    return job.posting?.status ?? legacyStatuses[job.status as keyof typeof legacyStatuses];
}

export function countRecruiterJobs(jobs: components['schemas']['RecruiterJob'][]): components['schemas']['RecruiterJobCounts'] {
    const counts: components['schemas']['RecruiterJobCounts'] = { total: jobs.length, byStatus: { DRAFT: 0, PENDING_REVIEW: 0, REJECTED: 0, HIDDEN: 0, ACTIVE: 0, PAUSED: 0, CLOSED: 0, EXPIRED: 0 } };
    for (const job of jobs) {
        const status = recruiterPostingStatus(job);
        if (status) counts.byStatus[status]++;
    }
    return counts;
}
