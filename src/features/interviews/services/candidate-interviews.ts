import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { candidateInterviewPageSchema, candidateInterviewQuerySchema, candidateInterviewResponseSchema, candidateInterviewSchema } from '@/lib/api/candidate-interview-schemas';
import type { CandidateInterviewQuery, CandidateInterviewResponse } from '../types';
import { readAllInterviewPages } from './read-all-pages';

export async function readCandidateInterviews(query: CandidateInterviewQuery = {}, signal?: AbortSignal) {
    const items = await readAllInterviewPages(async page => {
        const result = await apiClient.GET('/candidate/interviews', { params: { query: candidateInterviewQuerySchema.parse({ ...query, page, pageSize: 100 }) }, signal });
        if (result.error) throw toApiError(result.response.status, result.error);
        return candidateInterviewPageSchema.parse(result.data);
    }, signal);
    return [...new Map(items.filter(item => item.invitationStatus !== 'draft').map(item => [item.id, item])).values()];
}
export async function readCandidateInterview(id: string, signal?: AbortSignal) {
    const result = await apiClient.GET('/candidate/interviews/{interviewId}', { params: { path: { interviewId: id } }, signal });
    if (result.error) throw toApiError(result.response.status, result.error);
    return candidateInterviewSchema.parse(result.data);
}
export async function respondCandidateInterview(id: string, input: CandidateInterviewResponse, key: string) {
    const result = await apiClient.POST('/candidate/interviews/{interviewId}/respond', { params: { path: { interviewId: id } }, body: candidateInterviewResponseSchema.parse(input), headers: { 'Idempotency-Key': key } });
    if (result.error) throw toApiError(result.response.status, result.error);
    return candidateInterviewSchema.parse(result.data);
}
