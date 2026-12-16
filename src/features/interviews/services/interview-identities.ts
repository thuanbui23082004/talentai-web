import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { readAllInterviewPages } from './read-all-pages';

export type InterviewIdentity = { name: string; avatarUrl?: string; jobTitle?: string };
export type InterviewIdentityMap = Record<string, InterviewIdentity>;

/** Interview DTOs intentionally contain only brief identities. Resolve images
 * from the existing scoped collection, never one request per event/card.
 */
export async function readInterviewIdentities(role: 'candidate' | 'recruiter', signal?: AbortSignal, jobIds: readonly string[] = []): Promise<InterviewIdentityMap> {
    if (role === 'candidate') {
        const rows = await readAllInterviewPages(async page => {
            const result = await apiClient.GET('/candidate/application-tracking', { params: { query: { page, pageSize: 100 } }, signal });
            if (result.error || !result.data) throw toApiError(result.response.status, result.error);
            return result.data;
        }, signal);
        return Object.fromEntries(rows.map(row => [row.id, { name: row.companyName || 'Doanh nghiệp tuyển dụng', avatarUrl: row.companyLogoUrl, jobTitle: row.jobTitle }]));
    }
    const identities: InterviewIdentityMap = {};
    for (const jobId of jobIds) {
        const rows = await readAllInterviewPages(async page => {
            const result = await apiClient.GET('/recruiter/jobs/{jobId}/applications', {
                params: { path: { jobId }, query: { page, pageSize: 100 } }, signal,
            });
            if (result.error || !result.data) throw toApiError(result.response.status, result.error);
            return result.data;
        }, signal);
        for (const row of rows) {
            identities[row.id] = { name: row.fullName || row.email || 'Ứng viên', avatarUrl: row.avatarUrl, jobTitle: row.jobTitle };
        }
    }
    return identities;
}
