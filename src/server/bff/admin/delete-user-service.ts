import { z } from 'zod';
import { deleteUserInputSchema } from '@/features/admin/schemas/users';
import { getServerEnv, getBackendTimeoutMs } from '@/lib/env';
import { hasValidCsrf, isTrustedOrigin } from '../auth/cookies';
import { readRequestIdentity } from '../auth/session';
import { apiError } from '../responses';
import { exclusiveWrite, finishError, moderationError } from './moderation-upstream';

const businessCode = z.enum(['SELF_ACTION_FORBIDDEN', 'LAST_ADMIN_FORBIDDEN', 'ACCOUNT_ALREADY_DELETED']);
const backendError = z.object({ error: z.object({ code: businessCode }) });

/** Delete has an empty 204 response, unlike the JSON moderation endpoints. Never retry this write. */
export async function deleteAdminUserUpstream(request: Request, base: string, userId: string): Promise<Response> {
  try {
    if (request.method !== 'DELETE') return moderationError(405);
    if (!z.uuid().safeParse(userId).success || new URL(request.url).search) return moderationError(422);
    const identity = await readRequestIdentity(request);
    if (!identity) return moderationError(401);
    if (identity.user.role !== 'admin') return moderationError(403);
    const env = getServerEnv();
    if ((env.ADMIN_DATA_MODE ?? env.DATA_MODE) !== 'real') return moderationError(503);
    if (!isTrustedOrigin(request) || !hasValidCsrf(request)) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
    if (identity.userId === userId) return apiError(422, 'SELF_ACTION_FORBIDDEN', 'Không thể tự xóa tài khoản đang đăng nhập.');
    const input = deleteUserInputSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return moderationError(422);

    return await exclusiveWrite(`${base}/users/${userId}`, async () => {
      const response = await fetch(`${base.replace(/\/$/, '')}/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${identity.access}` },
        body: JSON.stringify(input.data), cache: 'no-store', redirect: 'error',
        signal: AbortSignal.timeout(getBackendTimeoutMs(20000)),
      });
      if (response.status === 204) return new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } });
      if ([400, 409, 422].includes(response.status)) {
        const parsed = backendError.safeParse(await response.json().catch(() => null));
        if (parsed.success) return apiError(parsed.data.error.code === 'SELF_ACTION_FORBIDDEN' ? 422 : 409,
          parsed.data.error.code, 'Không thể xóa tài khoản trong trạng thái hiện tại.');
      }
      // A 200 or timeout cannot be treated as proof of deletion.
      return moderationError(response.ok ? 503 : response.status);
    });
  } catch (error) { return finishError(error); }
}
