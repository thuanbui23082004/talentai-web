import { z } from 'zod';
import { getServerEnv, getBackendTimeoutMs } from '@/lib/env';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { hasValidCsrf, isTrustedOrigin } from '@/server/bff/auth/cookies';
import { apiError } from '@/server/bff/responses';

export const uuid = z.uuid();
export const instant = z.iso.datetime({ offset: true });
export const moderationReason = z.string().trim().min(5).max(500);
export const paging = { page: z.coerce.number().int().min(1).max(10000).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20) };
export function backendPage<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), page: z.number().int().nonnegative(), size: z.number().int().positive(), totalElements: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() });
}
export function pageMeta(page: { page: number; size: number; totalElements: number; totalPages: number }) {
  return { page: page.page + 1, pageSize: page.size, totalItems: page.totalElements, totalPages: page.totalPages };
}
export const reply = (data: unknown) => Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
export function moderationError(status: number): Response {
  const mapped = status === 400 ? 422 : [401,403,404,405,409,422,429].includes(status) ? status : 503;
  const code = mapped === 401 ? 'UNAUTHENTICATED' : mapped === 403 ? 'FORBIDDEN' : mapped === 404 ? 'NOT_FOUND' : mapped === 405 ? 'BAD_REQUEST' : mapped === 409 ? 'CONFLICT' : mapped === 422 ? 'VALIDATION_FAILED' : mapped === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE';
  return apiError(mapped, code, 'Không thể xác nhận kết quả. Vui lòng tải lại dữ liệu trước khi thao tác tiếp.');
}
export function finishError(error: unknown) { return error instanceof Response ? error : moderationError(503); }
export async function moderationContext(request: Request, base: string, mode: 'ADMIN_DATA_MODE' | 'ADMIN_CATALOG_DATA_MODE' = 'ADMIN_DATA_MODE') {
  const identity = await readRequestIdentity(request);
  if (!identity) throw moderationError(401);
  if (identity.user.role !== 'admin') throw moderationError(403);
  if ((getServerEnv()[mode] ?? getServerEnv().DATA_MODE) !== 'real') throw moderationError(503);
  if (request.method !== 'GET' && (!isTrustedOrigin(request) || !hasValidCsrf(request)))
    throw apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
  return async (endpoint: string, method = 'GET', body?: unknown): Promise<unknown> => {
    const response = await fetch(`${base.replace(/\/$/, '')}/${endpoint}`, {
      method, headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(20000)),
    });
    if (!response.ok) throw moderationError(response.status === 404 && /^admin\/(users|jobs|system-logs|anomalies)(\/summary)?(\?|$)/.test(endpoint) ? 503 : response.status);
    return response.json();
  };
}
const state = globalThis as typeof globalThis & { talentaiModerationWrites?: Set<string> };
const writes = state.talentaiModerationWrites ??= new Set<string>();
// Process-local protection, not durable idempotency. Never retry upstream writes.
export async function exclusiveWrite<T>(key: string, action: () => Promise<T>) {
  if (writes.has(key)) throw moderationError(409);
  writes.add(key);
  try { return await action(); } finally { writes.delete(key); }
}
