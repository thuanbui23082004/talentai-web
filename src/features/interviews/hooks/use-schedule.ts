'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { useSession } from '@/features/auth';
import { recruiterApplicationKeys } from '@/features/applications';
import { interviewQueryMetadata } from '@/lib/api/interview-query-metadata';
import { scheduleKeys } from '../schedule-query-keys';
import { readInvitedApplicant } from '../services/schedule-options';
import { cancelRecruiterInterview, createRecruiterInterview, editRecruiterInterview, readApplicationInterviews, readInterviewCalendar, readInterviewHistory, readRecruiterInterview, recordRecruiterResult, sendRecruiterInvitation } from '../services/recruiter-interviews';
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
export function useScheduleDetail(id: string, refetchOnMount: boolean | 'always' = true) {
    const { user } = useSession();
    return useQuery({ refetchOnMount, queryKey: scheduleKeys.detail(user?.id, id), meta: interviewQueryMetadata(user?.id), queryFn: ({ signal }) => readRecruiterInterview(id, signal), enabled: !!id && user?.role === 'recruiter', retry: false,
        structuralSharing: (previous, next) => {
            const old = previous as RecruiterInterview | undefined; const item = next as RecruiterInterview;
            return old && old.version > item.version ? old : item;
        },
    });
}
export function useScheduleHistory(id: string, version: number) {
    const { user } = useSession();
    return useQuery({
        queryKey: [...scheduleKeys.history(user?.id, id), version],
        meta: interviewQueryMetadata(user?.id),
        queryFn: async ({ signal }) => {
            // The history projection can lag a successful calendar write.
            let history = await readInterviewHistory(id, signal);
            for (const delay of [500, 1500, 3000]) {
                if (history.items.some(entry => entry.interviewId === id && entry.after && entry.after.version >= version)) break;
                await new Promise(resolve => setTimeout(resolve, delay));
                signal.throwIfAborted();
                history = await readInterviewHistory(id, signal);
            }
            return history;
        },
        enabled: !!id && user?.role === 'recruiter',
        retry: false,
    });
}
export function useApplicationInterviews(applicationId: string) {
    const { user } = useSession(); const client = useQueryClient();
    return useQuery({ queryKey: scheduleKeys.application(user?.id, applicationId), meta: interviewQueryMetadata(user?.id), enabled: !!applicationId && user?.role === 'recruiter', retry: false, staleTime: 10000,
        queryFn: async ({ signal }) => {
            const rows = await readApplicationInterviews(applicationId, signal);
            const items = new Map<string, RecruiterInterview>(rows.items.filter(item => item.applicationId === applicationId).map(item => [item.id, item]));
            for (const item of client.getQueryData<RecruiterInterview[]>(scheduleKeys.confirmed(user?.id)) ?? []) {
                if (item.applicationId === applicationId && (!items.has(item.id) || items.get(item.id)!.version < item.version)) items.set(item.id, item);
            }
            return { items: [...items.values()] };
        },
        structuralSharing: (previous, incoming) => ({ items: mergeInterviewSnapshots((previous as { items: RecruiterInterview[] } | undefined)?.items, (incoming as { items: RecruiterInterview[] }).items) }),
    });
}
export function useScheduleMutations() {
    const { user } = useSession(); const client = useQueryClient(); const { toast } = useToast();
    const refreshApplications = (item: RecruiterInterview) => Promise.all([
        client.invalidateQueries({ queryKey: recruiterApplicationKeys.all }),
        ...(item.jobId ? [client.invalidateQueries({ queryKey: recruiterApplicationKeys.jobApplicantsForJob(user?.id, item.jobId) }), client.invalidateQueries({ queryKey: recruiterApplicationKeys.jobPipeline(user?.id, item.jobId) }), client.invalidateQueries({ queryKey: recruiterApplicationKeys.jobApplicant(user?.id, item.applicationId) })] : []),
    ]);
    const success = async (item: RecruiterInterview, refreshApplicant = true) => {
        await Promise.all([
            client.cancelQueries({ queryKey: scheduleKeys.collections(user?.id) }),
            client.cancelQueries({ queryKey: scheduleKeys.detail(user?.id, item.id) }),
            client.cancelQueries({ queryKey: scheduleKeys.application(user?.id, item.applicationId) }),
        ]);
        client.setQueryData(scheduleKeys.detail(user?.id, item.id), item);
        client.setQueryData<RecruiterInterview[]>(scheduleKeys.confirmed(user?.id), previous => [...(previous ?? []).filter(old => old.id !== item.id), item]);
        client.setQueryData<{ items: RecruiterInterview[] }>(scheduleKeys.application(user?.id, item.applicationId), previous => previous ? { items: [...previous.items.filter(old => old.id !== item.id), item] } : undefined);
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
            client.invalidateQueries({ queryKey: scheduleKeys.application(user?.id, item.applicationId) }),
            client.invalidateQueries({ queryKey: ['recruiter-stats'] }),
            ...(refreshApplicant ? [refreshApplications(item)] : []),
        ]);
    };
    const invited = async (item: RecruiterInterview) => {
        const sent = item.status === 'scheduled' && item.invitationStatus === 'pending';
        await success(item, !sent);
        if (!sent) return;
        // The invitation command already commits the application stage. Read its
        // real version from the projection; never PATCH the status separately.
        void readInvitedApplicant(item.applicationId).then(applicant => {
            if (!['interview_scheduled', 'offered', 'hired', 'rejected', 'withdrawn'].includes(applicant.status)) throw new Error('Projection pending');
            client.setQueryData<typeof applicant>(recruiterApplicationKeys.jobApplicant(user?.id, applicant.id), previous => previous && previous.version > applicant.version ? previous : applicant);
            client.setQueryData<(typeof applicant)[]>(recruiterApplicationKeys.jobPipeline(user?.id, applicant.jobId), previous => previous?.map(current => current.id === applicant.id && current.version <= applicant.version ? applicant : current));
            return refreshApplications(item);
        }).catch(() => toast({ title: 'Lịch đã được gửi. Trạng thái hồ sơ đang đồng bộ; hãy làm mới để kiểm tra.', variant: 'info' }));
    };
    return {
        create: useMutation({ mutationFn: ({ input, key }: { input: InterviewCreate; key: string }) => createRecruiterInterview(input, key), retry: false, onSuccess: invited }),
        update: useMutation({ mutationFn: ({ id, input }: { id: string; input: InterviewUpdate }) => editRecruiterInterview(id, input), retry: false, onSuccess: item => success(item) }),
        send: useMutation({ mutationFn: ({ id, version }: { id: string; version: number }) => sendRecruiterInvitation(id, version), retry: false, onSuccess: invited }),
        cancel: useMutation({ mutationFn: ({ id, version, reason }: { id: string; version: number; reason: string }) => cancelRecruiterInterview(id, version, reason), retry: false, onSuccess: item => success(item) }),
        result: useMutation({ mutationFn: ({ id, input }: { id: string; input: InterviewResult }) => recordRecruiterResult(id, input), retry: false, onSuccess: item => success(item) }),
    };
}
