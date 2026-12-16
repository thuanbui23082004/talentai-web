'use client';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { readInterviewIdentities } from '../services/interview-identities';

export function useInterviewIdentities(jobIds: readonly string[] = []) {
    const { user } = useSession();
    const role = user?.role === 'recruiter' ? 'recruiter' : 'candidate';
    const jobs = [...new Set(jobIds)].sort();
    return useQuery({
        queryKey: ['interview-identities', role, user?.id, jobs],
        queryFn: ({ signal }) => readInterviewIdentities(role, signal, jobs),
        enabled: user?.role === 'candidate' || (user?.role === 'recruiter' && jobs.length > 0),
        staleTime: 5 * 60_000,
        retry: false,
    });
}
