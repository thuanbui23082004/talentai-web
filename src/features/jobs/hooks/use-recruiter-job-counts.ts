'use client';

import { useQueries } from '@tanstack/react-query';
import { postingStatuses, type PostingStatus } from '@/lib/jobs/recruiter-filters';
import { listRecruiterJobs } from '../services/recruiter-jobs';
import { recruiterJobKeys } from '../query-keys';

export function useRecruiterJobCounts() {
  const queries = useQueries({
    queries: [undefined, ...postingStatuses].map(status => {
      const filters = { page: 1, pageSize: 1, ...(status ? { status } : {}) };
      return {
        queryKey: [...recruiterJobKeys.lists(), filters],
        queryFn: ({ signal }: { signal: AbortSignal }) => listRecruiterJobs(filters, signal),
        staleTime: 30_000,
        retry: false,
      };
    }),
  });

  return {
    count: (status?: PostingStatus) => queries[status ? postingStatuses.indexOf(status) + 1 : 0]?.data?.meta.totalItems,
    isPending: queries.some(query => query.isPending),
    isError: queries.some(query => query.isError),
    refetch: () => Promise.all(queries.filter(query => query.isError).map(query => query.refetch())),
  };
}
