import { apiClient, ensureApiSession } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/generated/schema";

export type CandidateTracking = components["schemas"]["CandidateApplicationTracking"];
export type CandidateTrackingStatus = CandidateTracking["status"];
export type CandidateTrackingHistory = components["schemas"]["CandidateApplicationTrackingHistory"];

export async function withdrawApplication({ id, version }: Pick<CandidateTracking, "id" | "version">) {
    const result = await apiClient.POST("/applications/{applicationId}/withdraw", {
        params: { path: { applicationId: id } },
        headers: { "X-CSRF-Token": await ensureApiSession() },
        body: { version },
    });
    if (result.error || !result.data) throw toApiError(result.response.status, result.error);
    return result.data;
}

export async function listCandidateApplications(page: number, status?: CandidateTrackingStatus, signal?: AbortSignal, pageSize = 6) {
    const result = await apiClient.GET("/candidate/application-tracking", {
        params: { query: { page, pageSize, status } }, signal,
    });
    if (result.error || !result.data) throw toApiError(result.response.status, result.error);
    return result.data;
}

export async function getCandidateApplication(id: string, signal?: AbortSignal) {
    const result = await apiClient.GET("/candidate/application-tracking/{applicationId}", {
        params: { path: { applicationId: id } }, signal,
    });
    if (result.error || !result.data) throw toApiError(result.response.status, result.error);
    return result.data;
}

export async function getCandidateApplicationHistory(id: string, signal?: AbortSignal) {
    const result = await apiClient.GET("/candidate/application-tracking/{applicationId}/history", {
        params: { path: { applicationId: id } }, signal,
    });
    if (result.error || !result.data) throw toApiError(result.response.status, result.error);
    return result.data;
}
