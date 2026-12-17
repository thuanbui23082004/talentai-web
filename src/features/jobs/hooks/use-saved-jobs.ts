"use client";

import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { changeSavedJob, getSavedJobPage, getSavedJobs } from "../services/saved-jobs";
import { savedJobKeys } from "../query-keys";
import type { SavedJob, SavedJobResult } from "../types";

export function useSavedJobCount() {
    const { user } = useSession();
    const client = useQueryClient();
    const key = savedJobKeys.list(user?.id);
    return useQuery({
        queryKey: [...key, "count"],
        queryFn: async ({ signal }) => (await getSavedJobPage(1, 1, signal)).meta.totalItems,
        enabled: user?.role === "candidate",
        initialData: () => client.getQueryData<SavedJob[]>(key)?.length,
        initialDataUpdatedAt: () => client.getQueryState(key)?.dataUpdatedAt,
    });
}

export function useSavedJobs() {
    const { user } = useSession();
    return useQuery({ queryKey: savedJobKeys.list(user?.id), queryFn: ({ signal }) => getSavedJobs(signal), enabled: user?.role === "candidate" });
}

export function useSavedJobActions(callbacks?: { onSuccess?: (result: SavedJobResult | null, variables: { jobId: string; saved: boolean }) => void; onError?: () => void }) {
    const { user } = useSession(); const client = useQueryClient();
    const key = savedJobKeys.list(user?.id);
    return useMutation({
        mutationKey: savedJobKeys.mutations(user?.id), mutationFn: changeSavedJob,
        onMutate: () => client.cancelQueries({ queryKey: key }),
        onSuccess: (result, variables) => {
            if (!variables.saved) client.setQueryData<SavedJob[]>(key, previous => previous?.filter(item => item.job.id !== variables.jobId));
            callbacks?.onSuccess?.(result, variables);
        },
        onError: () => callbacks?.onError?.(),
        onSettled: () => client.invalidateQueries({ queryKey: key }),
    });
}

export function useSavedJobPending(jobId: string) {
    const { user } = useSession();
    return useIsMutating({ mutationKey: savedJobKeys.mutations(user?.id), predicate: (mutation) => (mutation.state.variables as { jobId?: string } | undefined)?.jobId === jobId }) > 0;
}
