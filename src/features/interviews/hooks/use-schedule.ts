'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSession } from '@/features/auth';
import { recruiterApplicationKeys } from '@/features/applications';
import { interviewQueryMetadata } from '@/lib/api/interview-query-metadata';
import { scheduleKeys } from '../schedule-query-keys';
import { cancelRecruiterInterview, createRecruiterInterview, editRecruiterInterview, readInterviewCalendar, readInterviewHistory, readRecruiterInterview, recordRecruiterResult, sendRecruiterInvitation } from '../services/recruiter-interviews';
import { interviewInRange, mergeInterviewSnapshots } from '../scheduling';
import type { InterviewCreate, InterviewQuery, InterviewResult, InterviewUpdate, RecruiterInterview } from '../types';

export function useScheduleClock() {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
    return now;
}

export function useSchedule(query: InterviewQuery) {
    const { user } = useSession(); const client = useQueryClient();
    return useQuery<RecruiterInterview[]>({ queryKey: scheduleKeys.calendar(user?.id, query), meta: interviewQueryMetadata(user?.id), queryFn: async ({ signal }) => {
        const rows = await readInterviewCalendar(query, signal);
        const confirmed = client.getQueryData<RecruiterInterview[]>(scheduleKeys.confirmed(user?.id)) ?? [];
        const items = new Map<string, RecruiterInterview>(rows.map(item => [item.id, item]));
        for (const item of confirmed) if (!items.has(item.id) || items.get(item.id)!.version < item.version) {
            if (interviewInRange(item, query)) items.set(item.id, item); else items.delete(item.id);
        }
        return [...items.values()];
    }, enabled: user?.role === 'recruiter', retry: false, structuralSharing: (previous, next) => mergeInterviewSnapshots(previous, next as RecruiterInterview[]) });
}
export function useScheduleDetail(id: string) {
    const { user } = useSession();
    return useQuery({ queryKey: scheduleKeys.detail(user?.id, id), meta: interviewQueryMetadata(user?.id), queryFn: ({ signal }) => readRecruiterInterview(id, signal), enabled: !!id && user?.role === 'recruiter', retry: false,
        structuralSharing: (previous, next) => {
            const old = previous as RecruiterInterview | undefined; const item = next as RecruiterInterview;
            return old && old.version > item.version ? old : item;
        },
    });
}
export function useScheduleHistory(id: string) {
    const { user } = useSession();
    return useQuery({ queryKey: scheduleKeys.history(user?.id, id), meta: interviewQueryMetadata(user?.id), queryFn: ({ signal }) => readInterviewHistory(id, signal), enabled: !!id && user?.role === 'recruiter', retry: false });
}
export function useScheduleMutations() {
    const { user } = useSession(); const client = useQueryClient();
    const success = async (item: RecruiterInterview) => {
        await Promise.all([
            client.cancelQueries({ queryKey: scheduleKeys.collections(user?.id) }),
            client.cancelQueries({ queryKey: scheduleKeys.detail(user?.id, item.id) }),
        ]);
        client.setQueryData(scheduleKeys.detail(user?.id, item.id), item);
        client.setQueryData<RecruiterInterview[]>(scheduleKeys.confirmed(user?.id), previous => [...(previous ?? []).filter(old => old.id !== item.id), item]);
        for (const [key, data] of client.getQueriesData<RecruiterInterview[]>({ queryKey: scheduleKeys.collections(user?.id) })) {
            if (!data) continue;
            const q = key.at(-1) as InterviewQuery;
            const belongs = interviewInRange(item, q);
            client.setQueryData(key, belongs ? [...data.filter(old => old.id !== item.id), item] : data.filter(old => old.id !== item.id));
        }
        // Apply the authoritative write immediately; refresh independent views
        // in the background instead of holding the modal open for more GETs.
        void Promise.all([
            client.invalidateQueries({ queryKey: scheduleKeys.collections(user?.id) }),
            client.invalidateQueries({ queryKey: scheduleKeys.detail(user?.id, item.id) }),
            client.invalidateQueries({ queryKey: scheduleKeys.history(user?.id, item.id) }),
            client.invalidateQueries({ queryKey: ['recruiter-applications'] }),
            client.invalidateQueries({ queryKey: ['recruiter-stats'] }),
            ...(item.jobId ? [
                client.invalidateQueries({ queryKey: recruiterApplicationKeys.jobApplicantsForJob(user?.id, item.jobId) }),
                client.invalidateQueries({ queryKey: recruiterApplicationKeys.jobPipeline(user?.id, item.jobId) }),
                client.invalidateQueries({ queryKey: recruiterApplicationKeys.jobApplicant(user?.id, item.applicationId) }),
            ] : []),
        ]);
    };
    return {
        create: useMutation({ mutationFn: ({ input, key }: { input: InterviewCreate; key: string }) => createRecruiterInterview(input, key), retry: false, onSuccess: success }),
        update: useMutation({ mutationFn: ({ id, input }: { id: string; input: InterviewUpdate }) => editRecruiterInterview(id, input), retry: false, onSuccess: success }),
        send: useMutation({ mutationFn: ({ id, version }: { id: string; version: number }) => sendRecruiterInvitation(id, version), retry: false, onSuccess: success }),
        cancel: useMutation({ mutationFn: ({ id, version, reason }: { id: string; version: number; reason: string }) => cancelRecruiterInterview(id, version, reason), retry: false, onSuccess: success }),
        result: useMutation({ mutationFn: ({ id, input }: { id: string; input: InterviewResult }) => recordRecruiterResult(id, input), retry: false, onSuccess: success }),
    };
}
