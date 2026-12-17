import { z } from 'zod';
import { getBackendTimeoutMs, getServerEnv } from '@/lib/env';
import { activeUsersDataSchema } from '@/features/admin/schemas/active-users';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { apiError } from '@/server/bff/responses';

const ACTIVE_USERS_PATH = '/api/bff/admin/active-users';
const DEFAULT_RETRY_AFTER_SECONDS = 30;
const MIN_RETRY_AFTER_SECONDS = 5;
const MAX_RETRY_AFTER_SECONDS = 300;

const gatewayEnvelopeSchema = z.union([
  z.object({ success: z.literal(true), data: z.unknown() }),
  z.object({ code: z.literal(200), message: z.string(), data: z.unknown() }),
]);

function noStoreError(status: number, code: Parameters<typeof apiError>[1], message: string, retryAfter?: number) {
  const response = apiError(status, code, message);
  response.headers.set('Cache-Control', 'private, no-store');
  if (retryAfter !== undefined) {
    response.headers.set('Retry-After', String(retryAfter));
  }
  return response;
}

export function parseRetryAfterSeconds(header: string | null): number {
  if (!header) return DEFAULT_RETRY_AFTER_SECONDS;
  const parsed = Number.parseInt(header.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_RETRY_AFTER_SECONDS;
  return Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(MIN_RETRY_AFTER_SECONDS, parsed));
}

export function isAdminActiveUsersRequest(request: Request): boolean {
  return new URL(request.url).pathname === ACTIVE_USERS_PATH;
}

export async function handleAdminActiveUsers(
  request: Request,
  baseUrl: string,
): Promise<Response> {
  if (request.method !== 'GET') {
    return noStoreError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
  }

  const url = new URL(request.url);
  if (url.search) {
    return noStoreError(422, 'VALIDATION_FAILED', 'Endpoint này không nhận tham số truy vấn.');
  }

  const env = getServerEnv();
  if ((env.ADMIN_DATA_MODE ?? env.DATA_MODE) !== 'real') {
    return noStoreError(503, 'SERVICE_UNAVAILABLE', 'Nguồn theo dõi người dùng hoạt động chưa sẵn sàng.');
  }

  let identity: Awaited<ReturnType<typeof readRequestIdentity>>;
  try {
    identity = await readRequestIdentity(request);
  } catch {
    return noStoreError(503, 'SERVICE_UNAVAILABLE', 'Không thể kiểm tra phiên đăng nhập.');
  }

  if (!identity) {
    return noStoreError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
  }
  if (identity.user.role !== 'admin') {
    return noStoreError(403, 'FORBIDDEN', 'Chỉ quản trị viên được truy cập.');
  }

  try {
    const target = `${baseUrl.replace(/\/$/, '')}/admin/active-users`;
    const upstream = await fetch(target, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${identity.access}`,
      },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(getBackendTimeoutMs(10000)),
    });

    if (upstream.status === 429) {
      const retryAfter = parseRetryAfterSeconds(upstream.headers.get('Retry-After'));
      return noStoreError(
        429,
        'RATE_LIMITED',
        'Vượt giới hạn tần suất truy vấn. Hệ thống sẽ tự động thử lại sau ít giây.',
        retryAfter,
      );
    }

    if (upstream.status === 401) {
      return noStoreError(401, 'UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn.');
    }
    if (upstream.status === 403) {
      return noStoreError(403, 'FORBIDDEN', 'Tài khoản không có quyền quản trị.');
    }
    if (!upstream.ok) {
      return noStoreError(
        503,
        'SERVICE_UNAVAILABLE',
        'Không thể lấy số liệu người dùng hoạt động từ API Gateway.',
      );
    }

    const body: unknown = await upstream.json();
    const envelope = gatewayEnvelopeSchema.parse(body);
    const data = activeUsersDataSchema.parse(envelope.data);
    return Response.json(
      {
        ...data,
        timestamp: new Date(data.timestamp).toISOString(),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Admin active-users payload validation failed', {
        path: ACTIVE_USERS_PATH,
        issues: error.issues.map((issue) => ({ path: issue.path.join('.'), code: issue.code })),
      });
    } else {
      console.error('Admin active-users upstream request failed', {
        path: ACTIVE_USERS_PATH,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
    return noStoreError(
      503,
      'SERVICE_UNAVAILABLE',
      'Redis hoặc API Gateway tạm thời gián đoạn.',
    );
  }
}
