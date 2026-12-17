import { apiClient, ensureApiSession } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import type { ApplicationFilters, ApplicationSubmitInput } from "../types";
import type { components } from '@/lib/api/generated/schema';

export async function submitApplication(body: ApplicationSubmitInput) {
    const { data, error, response } = await apiClient.POST("/applications", { body, headers: { "X-CSRF-Token": await ensureApiSession() } });
    if (!data || error) throw toApiError(response.status, error);
    return data;
}

export async function getApplications(filters: ApplicationFilters, signal?: AbortSignal) {
    const { data, error, response } = await apiClient.GET("/applications", { params: { query: filters }, signal });
    if (!data || error) throw toApiError(response.status, error);
    return data;
}

export async function getInterviews(signal?: AbortSignal) {
    // Follow all pages so interviews on later pages are never mistaken for missing schedules.
    const items = [];
    for (let page = 1; ; page++) {
        const { data, error, response } = await apiClient.GET("/candidate/interviews", { params: { query: { page, pageSize: 100 } }, signal });
        if (!data || error) throw toApiError(response.status, error);
        items.push(...data.items);
        if (page >= data.meta.totalPages) return items;
    }
}

export async function acceptInterview(command: { interviewId: string; invitation: Pick<components['schemas']['InterviewRespondRequest'], 'version' | 'invitationRevision'>; key: string }) {
    const csrf = await apiClient.GET("/auth/csrf");
    if (!csrf.data || csrf.error) throw toApiError(csrf.response.status, csrf.error);
    const { data, error, response } = await apiClient.POST("/candidate/interviews/{interviewId}/respond", {
        params: { path: { interviewId: command.interviewId } }, headers: { "X-CSRF-Token": csrf.data.csrfToken, 'Idempotency-Key': command.key }, body: { response: "accepted", ...command.invitation },
    });
    if (!data || error) throw toApiError(response.status, error);
    return data;
}
