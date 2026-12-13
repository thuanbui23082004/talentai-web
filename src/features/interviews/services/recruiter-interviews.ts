import { z } from 'zod';
import { apiClient } from '@/lib/api';
import { toApiError } from '@/lib/api/errors';
import { recruiterInterviewSchema, recruiterInterviewPageSchema, recruiterInterviewQuerySchema, recruiterInterviewHistorySchema } from '@/lib/api/recruiter-interview-schemas';
import type { InterviewCreate, InterviewQuery, InterviewResult, InterviewUpdate } from '../types';
import { readAllInterviewPages } from './read-all-pages';

export async function readApplicationInterviews(applicationId: string, signal?: AbortSignal) {
    const result = await apiClient.GET('/recruiter/applications/{applicationId}/interviews', { params: { path: { applicationId } }, signal });
    if (result.error) throw toApiError(result.response.status, result.error);
    return z.object({ items: z.array(recruiterInterviewSchema) }).parse(result.data);
}

export async function readInterviewPage(query: InterviewQuery, signal?: AbortSignal) {
    const result = await apiClient.GET('/recruiter/interviews', { params: { query: recruiterInterviewQuerySchema.parse(query) }, signal });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewPageSchema.parse(result.data);
}
export async function readInterviewCalendar(query: InterviewQuery, signal?: AbortSignal) {
    const items = await readAllInterviewPages(page => readInterviewPage({ ...query, page, pageSize: 100 }, signal), signal);
    return [...new Map(items.map(item => [item.id, item])).values()];
}
export async function readRecruiterInterview(id: string, signal?: AbortSignal) {
    const result = await apiClient.GET('/recruiter/interviews/{interviewId}', { params: { path: { interviewId: id } }, signal });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewSchema.parse(result.data);
}
export async function readInterviewHistory(id: string, signal?: AbortSignal) {
    const result = await apiClient.GET('/recruiter/interviews/{interviewId}/history', { params: { path: { interviewId: id } }, signal });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewHistorySchema.parse(result.data);
}
export async function createRecruiterInterview(body: InterviewCreate, key: string) {
    const result = await apiClient.POST('/recruiter/interviews', { body, headers: { 'Idempotency-Key': key } });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewSchema.parse(result.data);
}
export async function editRecruiterInterview(id: string, body: InterviewUpdate) {
    const result = await apiClient.PATCH('/recruiter/interviews/{interviewId}', { params: { path: { interviewId: id } }, body });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewSchema.parse(result.data);
}
export async function sendRecruiterInvitation(id: string, version: number) {
    const result = await apiClient.POST('/recruiter/interviews/{interviewId}/send-invitation', { params: { path: { interviewId: id } }, body: { version } });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewSchema.parse(result.data);
}
export async function cancelRecruiterInterview(id: string, version: number, reason: string) {
    const result = await apiClient.POST('/recruiter/interviews/{interviewId}/cancel', { params: { path: { interviewId: id } }, body: { version, reason } });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewSchema.parse(result.data);
}
export async function recordRecruiterResult(id: string, body: InterviewResult) {
    const result = await apiClient.PUT('/recruiter/interviews/{interviewId}/result', { params: { path: { interviewId: id } }, body });
    if (result.error) throw toApiError(result.response.status, result.error);
    return recruiterInterviewSchema.parse(result.data);
}
