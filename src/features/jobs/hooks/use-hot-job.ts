'use client';
import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getHotJobOperation, requestHotJob } from '../services/hot-jobs';
import { jobKeys, recruiterJobKeys } from '../query-keys';
import { subscriptionPlanKeys } from '@/features/recruiter-services';
import { getRecruiterJob } from '../services/recruiter-jobs';

export function useHotJob(jobId: string, enabled: boolean) {
  const client = useQueryClient();
  const key = useRef<string | null>(null);
  const pollingStarted = useRef(0);
  const queryKey = recruiterJobKeys.hot(jobId);
  const query = useQuery({ queryKey, queryFn: () => { pollingStarted.current ||= Date.now(); return getHotJobOperation(jobId); }, enabled, retry: false,
    refetchInterval: query => query.state.data?.status === 'PENDING' && Date.now() - pollingStarted.current < 60000 ? 2000 : false,
  });
  const mutation = useMutation({ retry: false, mutationFn: async () => {
    key.current ??= crypto.randomUUID();
    return requestHotJob(jobId, key.current);
  }, onSuccess: operation => {
    pollingStarted.current = Date.now();
    client.setQueryData(queryKey, operation);
    if (operation.status === 'REJECTED') key.current = null;
  } });
  const status = query.data?.status;
  const details = useQuery({ queryKey: recruiterJobKeys.detail(jobId), queryFn: () => getRecruiterJob(jobId), enabled: enabled && status === 'GRANTED', retry: false });
  useEffect(() => {
    if (status === 'REJECTED' || status === 'GRANTED') key.current = null;
    if (status === 'REJECTED') void client.invalidateQueries({ queryKey: subscriptionPlanKeys.current });
    if (status === 'GRANTED') {
      void client.invalidateQueries({ queryKey: recruiterJobKeys.detail(jobId) });
      void client.invalidateQueries({ queryKey: recruiterJobKeys.lists() });
      void client.invalidateQueries({ queryKey: jobKeys.all });
      void client.invalidateQueries({ queryKey: subscriptionPlanKeys.current });
    }
  }, [status, client, jobId]);
  return { query, mutation, currentJob: details.data, refresh: () => { pollingStarted.current = Date.now(); void query.refetch(); if (status === 'GRANTED') void details.refetch(); } };
}
