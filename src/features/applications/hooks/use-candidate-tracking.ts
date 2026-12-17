"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { applicationKeys } from "../query-keys";
import { getCandidateApplication, getCandidateApplicationHistory, listCandidateApplications, withdrawApplication, type CandidateTracking, type CandidateTrackingStatus } from "../services/candidate-tracking";

export function useHasApplied(jobId?: string) {
    const { user } = useSession();
    const { data } = useQuery({
        queryKey: [...applicationKeys.tracking, user?.id, "job-ids"],
        enabled: !!jobId && user?.role === "candidate",
        staleTime: 30_000,
        retry: false,
        queryFn: async ({ signal }) => {
            const ids = new Set<string>();
            let page = 1;
            while (true) {
                const result = await listCandidateApplications(page, undefined, signal, 100);
                for (const item of result.items) ids.add(item.jobId);
                if (page >= result.meta.totalPages) return ids;
                page++;
            }
        },
    });
    return !!jobId && !!data?.has(jobId);
}

export function useWithdrawApplication() {
    const client = useQueryClient();
    const { user } = useSession();
    return useMutation({
        mutationFn: withdrawApplication,
        retry: false,
        onSuccess: item => {
            client.setQueryData<CandidateTracking>([...applicationKeys.tracking, user?.id, "detail", item.id],
                previous => previous ? { ...previous, status: item.status, updatedAt: item.updatedAt, version: item.version } : item);
        },
        onSettled: () => {
            void client.invalidateQueries({ queryKey: [...applicationKeys.tracking, user?.id] });
            void client.invalidateQueries({ queryKey: applicationKeys.all });
        },
    });
}

export function useCandidateTracking(page: number, status?: CandidateTrackingStatus, pageSize = 6) {
    const { user } = useSession();
    return useQuery({
        queryKey: [...applicationKeys.tracking, user?.id, page, status, pageSize],
        queryFn: ({ signal }) => listCandidateApplications(page, status, signal, pageSize),
        enabled: Boolean(user), placeholderData: keepPreviousData, retry: false,
    });
}

export function useCandidateTrackingDetail(id: string | null) {
    const { user } = useSession();
    return useQuery({
        queryKey: [...applicationKeys.tracking, user?.id, "detail", id],
        queryFn: ({ signal }) => getCandidateApplication(id!, signal),
        enabled: Boolean(user && id), retry: false,
    });
}

export function useCandidateTrackingHistory(id: string | null) {
    const { user } = useSession();
    return useQuery({
        queryKey: [...applicationKeys.tracking, user?.id, "history", id],
        queryFn: ({ signal }) => getCandidateApplicationHistory(id!, signal),
        enabled: Boolean(user && id), retry: false,
    });
}
