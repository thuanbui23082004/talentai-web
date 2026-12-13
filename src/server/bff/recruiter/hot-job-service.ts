import { z } from 'zod';
import { hotJobOperationSchema } from '@/lib/api/hot-job-schemas';
import type { components } from '@/lib/api/generated/schema';
import { hasValidCsrf, isTrustedOrigin } from '../auth/cookies';
import { readRequestIdentity } from '../auth/session';
import { apiError } from '../responses';
import { mockHotJob } from './hot-job-mock';

export async function handleHotJob(request: Request, jobId: string, baseUrl?: string) {
  if (!['GET', 'POST'].includes(request.method)) return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
  if (!z.uuid().safeParse(jobId).success) return apiError(422, 'VALIDATION_FAILED', 'Tin tuyển dụng không hợp lệ.');
  if (request.method === 'POST' && (!isTrustedOrigin(request) || !hasValidCsrf(request))) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
  const key = request.headers.get('Idempotency-Key');
  if (request.method === 'POST' && !z.uuid().safeParse(key).success) return apiError(422, 'VALIDATION_FAILED', 'Mã yêu cầu không hợp lệ.');
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'recruiter') return apiError(403, 'FORBIDDEN', 'Chức năng dành cho nhà tuyển dụng.');
    if (!baseUrl) return mockHotJob(request, identity.userId, jobId, key);
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/recruiter/jobs/${jobId}/hot`, {
      method: request.method,
      headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}`, ...(key ? { 'Idempotency-Key': key } : {}) },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const codes: Record<number, components['schemas']['ErrorCode']> = { 400: 'VALIDATION_FAILED', 401: 'SESSION_EXPIRED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 412: 'JOB_CLOSED', 429: 'RATE_LIMITED' };
      return apiError(codes[response.status] ? response.status : 503, codes[response.status] ?? 'SERVICE_UNAVAILABLE', 'Chưa thể gắn tin hot. Vui lòng kiểm tra trạng thái và thử lại.');
    }
    if (response.status !== (request.method === 'POST' ? 202 : 200)) throw new Error('Unexpected hot response');
    const operation = hotJobOperationSchema.parse(await response.json());
    if (operation.jobId !== jobId) throw new Error('Unexpected job');
    return Response.json(operation, { status: response.status, headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return apiError(503, 'SERVICE_UNAVAILABLE', 'Chưa xác nhận được yêu cầu gắn tin hot. Vui lòng kiểm tra trạng thái trước khi thử lại.'); }
}
