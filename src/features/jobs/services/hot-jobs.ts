import { z } from 'zod';
import { apiClient } from '@/lib/api';
import { hotJobOperationSchema } from '@/lib/api/hot-job-schemas';
import { jobRequestError } from './errors';

export async function getHotJobOperation(jobId: string) {
  const result = await apiClient.GET('/recruiter/jobs/{jobId}/hot', { params: { path: { jobId } } });
  if (result.error) throw jobRequestError(result.error, result.response.status);
  return hotJobOperationSchema.parse(result.data);
}

export async function requestHotJob(jobId: string, key: string) {
  const csrf = await apiClient.GET('/auth/csrf');
  if (csrf.error) throw jobRequestError(csrf.error, csrf.response.status);
  const token = z.object({ csrfToken: z.string() }).parse(csrf.data).csrfToken;
  const result = await apiClient.POST('/recruiter/jobs/{jobId}/hot', {
    params: { path: { jobId }, header: { 'Idempotency-Key': key } },
    headers: { 'X-CSRF-Token': token },
  });
  if (result.error) throw jobRequestError(result.error, result.response.status);
  return hotJobOperationSchema.parse(result.data);
}
