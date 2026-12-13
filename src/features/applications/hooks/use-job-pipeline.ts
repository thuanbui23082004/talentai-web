'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { listJobPipeline, updateJobApplicantStatus } from '../services/recruiter-applications';
import { recruiterApplicationKeys } from '../query-keys';
import { reconcileJobPipeline } from '../job-pipeline-view';
import type { JobApplicant } from '../types';
export function useJobPipeline(jobId: string) {
  const client = useQueryClient();
  const {
    user
  } = useSession();
  const queryKey = recruiterApplicationKeys.jobPipeline(user?.id, jobId);
  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const items = await listJobPipeline(jobId, signal);
      return reconcileJobPipeline(client.getQueryData<JobApplicant[]>(queryKey), items);
    },
    enabled: !!jobId && user?.role === 'recruiter',
    retry: false
  });
}
export function useJobPipelineMove(jobId: string) {
  const client = useQueryClient();
  const {
    user
  } = useSession();
  return useMutation({
    mutationFn: updateJobApplicantStatus,
    retry: false,
    onSuccess: async item => {
      const queryKey = recruiterApplicationKeys.jobPipeline(user?.id, jobId);
      await client.cancelQueries({ queryKey });
      client.setQueryData<JobApplicant[]>(queryKey, items => items?.map(current =>
        current.id === item.id && current.version <= item.version ? item : current,
      ));
      client.setQueryData<JobApplicant>(recruiterApplicationKeys.jobApplicant(user?.id, item.id), current =>
        current && current.version > item.version ? current : item,
      );
    },
    // Refresh even after a timeout/conflict: the server may have already saved the change.
    onSettled: async (_data, _error, variables) => {
      await Promise.all([client.invalidateQueries({
        queryKey: recruiterApplicationKeys.jobPipeline(user?.id, jobId)
      }), client.invalidateQueries({
        queryKey: recruiterApplicationKeys.jobApplicantsForJob(user?.id, jobId)
      }), client.invalidateQueries({ queryKey: recruiterApplicationKeys.jobApplicant(user?.id, variables.id) }),
      client.invalidateQueries({ queryKey: recruiterApplicationKeys.all })]);
    }
  });
}
