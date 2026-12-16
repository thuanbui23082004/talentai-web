'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { notificationKeys } from '@/features/notifications';
import { interviewQueryMetadata } from '@/lib/api/interview-query-metadata';
import { candidateInterviewKeys } from '../candidate-query-keys';
import { readCandidateInterview, readCandidateInterviews, respondCandidateInterview } from '../services/candidate-interviews';
import { mergeInterviewSnapshots } from '../scheduling';
import { candidateInterviewMatches } from '../candidate-scheduling';
import type { CandidateInterview, CandidateInterviewQuery, CandidateInterviewResponse } from '../types';

export function useCandidateInterviews(query: CandidateInterviewQuery = {}) {
    const { user } = useSession(); const client = useQueryClient();
    return useQuery({ queryKey: candidateInterviewKeys.list(user?.id, query), meta: interviewQueryMetadata(user?.id), enabled: user?.role === 'candidate', retry: false, queryFn: async ({ signal }) => {
        const rows = await readCandidateInterviews(query, signal);
        const confirmed = client.getQueryData<CandidateInterview[]>(candidateInterviewKeys.confirmed(user?.id)) ?? [];
        const merged = new Map<string, CandidateInterview>(rows.map(item => [item.id, item]));
        for (const item of confirmed) if (!merged.has(item.id) || merged.get(item.id)!.version < item.version) { if (candidateInterviewMatches(item, query)) merged.set(item.id, item); else merged.delete(item.id); }
        return [...merged.values()];
    }, structuralSharing: (previous, next) => mergeInterviewSnapshots(previous, next as CandidateInterview[]) });
}
export function useCandidateInterview(id: string, refetchOnMount: boolean | 'always' = true) {
    const { user } = useSession();
    return useQuery({ refetchOnMount, queryKey: candidateInterviewKeys.detail(user?.id, id), meta: interviewQueryMetadata(user?.id), enabled: !!id && user?.role === 'candidate', retry: false, queryFn: ({ signal }) => readCandidateInterview(id, signal), structuralSharing: (previous, next) => { const old = previous as CandidateInterview | undefined; const item = next as CandidateInterview; return old && old.version > item.version ? old : item; } });
}
export function useCandidateInterviewResponse() {
    const { user } = useSession(); const client = useQueryClient();
    return useMutation({ retry: false, mutationFn: ({ id, input, key }: { id: string; input: CandidateInterviewResponse; key: string }) => respondCandidateInterview(id, input, key), onSuccess: async item => {
        await Promise.all([
            client.cancelQueries({ queryKey: candidateInterviewKeys.lists(user?.id) }),
            client.cancelQueries({ queryKey: candidateInterviewKeys.detail(user?.id, item.id) }),
        ]);
        client.setQueryData(candidateInterviewKeys.detail(user?.id, item.id), item);
        client.setQueryData<CandidateInterview[]>(candidateInterviewKeys.confirmed(user?.id), previous => [...(previous ?? []).filter(old => old.id !== item.id), item]);
        for (const [key, data] of client.getQueriesData<CandidateInterview[]>({ queryKey: candidateInterviewKeys.lists(user?.id) })) {
            if (!data) continue;
            const query = key.at(-1) as CandidateInterviewQuery;
            client.setQueryData(key, [...data.filter(old => old.id !== item.id), ...(candidateInterviewMatches(item, query) ? [item] : [])]);
        }
        void Promise.all([client.invalidateQueries({ queryKey: candidateInterviewKeys.lists(user?.id) }), client.invalidateQueries({ queryKey: candidateInterviewKeys.detail(user?.id, item.id) }), client.invalidateQueries({ queryKey: ['application-interviews', user?.id] }), client.invalidateQueries({ queryKey: notificationKeys.all(user?.id) })]);
    } });
}
