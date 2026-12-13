import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { readAllInterviewPages } from './read-all-pages';
export async function readScheduleApplicant(id: string, signal?: AbortSignal) {
    const result = await apiClient.GET('/recruiter/job-applications/{applicationId}', { params: { path: { applicationId: id } }, signal });
    if (result.error || !result.data) throw toApiError(result.response.status, result.error);
    return result.data;
}

/** Read-after-write convergence only; a failed GET is never retried here. */
export async function readInvitedApplicant(id: string) {
    let item = await readScheduleApplicant(id);
    for (const delay of [500, 1500]) {
        if (['interview_scheduled', 'offered', 'hired', 'rejected', 'withdrawn'].includes(item.status)) break;
        await new Promise(resolve => setTimeout(resolve, delay));
        item = await readScheduleApplicant(id);
    }
    return item;
}
export async function readScheduleJobs(signal?: AbortSignal) {
    return readAllInterviewPages(async page => {
        const result = await apiClient.GET('/recruiter/jobs', { params: { query: { page, pageSize: 100 } }, signal });
        if (result.error || !result.data) throw toApiError(result.response.status, result.error);
        return result.data;
    }, signal);
}
export async function readScheduleApplicants(jobId: string, signal?: AbortSignal) {
    const groups = await Promise.all((['shortlisted', 'interview_scheduled'] as const).map(status =>
        readAllInterviewPages(async page => {
            const result = await apiClient.GET('/recruiter/jobs/{jobId}/applications', { params: { path: { jobId }, query: { status, page, pageSize: 100 } }, signal });
            if (result.error || !result.data) throw toApiError(result.response.status, result.error);
            return result.data;
        }, signal)));
    const rows = groups.flat();
    return [...new Map(rows.map(row => [row.id, row])).values()];
}
