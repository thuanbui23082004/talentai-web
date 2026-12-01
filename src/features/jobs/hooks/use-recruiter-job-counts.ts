'use client';

import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import type { PostingStatus } from '@/lib/jobs/recruiter-filters';
import { getRecruiterJobCounts } from '../services/recruiter-jobs';
import { recruiterJobKeys } from '../query-keys';

export function useRecruiterJobCounts() {
  const { user } = useSession();
  const query = useQuery({
    queryKey: recruiterJobKeys.counts(user?.id),
    queryFn: ({ signal }) => getRecruiterJobCounts(signal),
    enabled: user?.role === 'recruiter',
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  return {
    count: (status?: PostingStatus) => status ? query.data?.byStatus[status] : query.data?.total,
    isPending: query.isPending,
    isError: query.isError,
    refetch: () => query.refetch(),
  };
}
