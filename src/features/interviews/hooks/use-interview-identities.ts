'use client';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { readInterviewIdentities } from '../services/interview-identities';

export function useInterviewIdentities() {
    const { user } = useSession();
    const role = user?.role === 'recruiter' ? 'recruiter' : 'candidate';
    return useQuery({
        queryKey: ['interview-identities', role, user?.id],
        queryFn: ({ signal }) => readInterviewIdentities(role, signal),
        enabled: user?.role === 'candidate' || user?.role === 'recruiter',
        staleTime: 5 * 60_000,
        retry: false,
    });
}
