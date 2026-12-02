import { z } from 'zod';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { hasValidCsrf, isTrustedOrigin } from '@/server/bff/auth/cookies';
import { apiError } from '@/server/bff/responses';
import { getServerEnv, getBackendTimeoutMs } from '@/lib/env';
import { exclusiveWrite } from './moderation-upstream';
import { adminNotificationInputSchema, adminNotificationReceiptSchema, backendNotificationTypeSchema } from '@/features/admin/schemas/notifications';
const upstream = z.object({ success: z.literal(true), data: z.object({ id: z.string().min(1), recipientId: z.uuid(), type: backendNotificationTypeSchema,
  subject: z.string(), body: z.string(), channel: z.literal('in_app'), read: z.boolean(), createdAt: z.iso.datetime({ offset: true }) }) });
const failed = () => apiError(503, 'SERVICE_UNAVAILABLE', 'Chưa thể xác nhận kết quả yêu cầu thông báo. Kiểm tra người nhận trước khi gửi lại.');
export async function handleAdminNotificationCreate(request: Request, baseUrl: string) {
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'admin') return apiError(403, 'FORBIDDEN', 'Chỉ quản trị viên được tạo thông báo.');
    if (request.method !== 'POST') return apiError(405, 'BAD_REQUEST', 'Chức năng này chỉ tiếp nhận yêu cầu tạo thông báo.');
    if (!isTrustedOrigin(request) || !hasValidCsrf(request)) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
    if (new URL(request.url).search) return apiError(422, 'VALIDATION_FAILED', 'Yêu cầu không hỗ trợ tham số truy vấn.');
    if ((getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) !== 'real') return failed();
    const input = adminNotificationInputSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return apiError(422, 'VALIDATION_FAILED', 'Người nhận, loại, tiêu đề hoặc nội dung thông báo không hợp lệ.');
    return await exclusiveWrite('notification:create:' + identity.user.id, async () => {
      const headers = { Accept: 'application/json', Authorization: `Bearer ${identity.access}` };
      const root = baseUrl.replace(/\/$/, '');
      const recipient = await fetch(`${root}/admin/users/${input.data.recipientId}`, { headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(10000)) });
      if (recipient.status === 404) return apiError(404, 'NOT_FOUND', 'Tài khoản người nhận không tồn tại.');
      if (!recipient.ok) return failed();
      const recipientBody = z.object({ success: z.literal(true), data: z.object({ id: z.uuid() }) }).parse(await recipient.json());
      if (recipientBody.data.id !== input.data.recipientId) return failed();
      const response = await fetch(`${root}/notifications`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: input.data.recipientId, type: input.data.type, channel: 'in_app', subject: input.data.title, body: input.data.body }),
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(10000)) });
      if (!response.ok) {
        if ([400,422].includes(response.status)) return apiError(422, 'VALIDATION_FAILED', 'Dịch vụ từ chối nội dung thông báo.');
        if (response.status === 403) return apiError(403, 'FORBIDDEN', 'Dịch vụ không cho phép tạo thông báo.');
        if (response.status === 429) return apiError(429, 'RATE_LIMITED', 'Vui lòng chờ trước khi gửi yêu cầu mới.');
        return failed();
      }
      if (response.status !== 201) return failed();
      const item = upstream.parse(await response.json()).data;
      if (item.recipientId !== input.data.recipientId || item.type !== input.data.type || item.subject !== input.data.title || item.body !== input.data.body) return failed();
      // This API can return201 even when preferences skip persistence. Never
      // infer stored/delivered/read or offer a fabricated global sent-history.
      return Response.json(adminNotificationReceiptSchema.parse({ id: item.id, recipientId: item.recipientId, type: item.type, createdAt: item.createdAt,
        outcome: 'accepted', persistence: 'unverified', delivery: 'unverified' }), { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
    });
  } catch (error) { return error instanceof Response ? error : failed(); }
}
