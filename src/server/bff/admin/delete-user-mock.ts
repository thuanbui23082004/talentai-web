import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import type { components } from '@/lib/api/generated/schema';
import { deleteUserInputSchema } from '@/features/admin/schemas/users';
import { getMockAccounts } from '../recruiter/account-company-handler';
import { getRecruiterMockStore, type MockSession } from '../recruiter/mock-store';
import { isTrustedOrigin } from '../auth/cookies';
import { getAdminActivity } from './admin-users-store';

type User = components['schemas']['AdminUserDetail'];
const apiError = (status: number, code: components['schemas']['ErrorCode'], message: string) =>
  NextResponse.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'private, no-store' } });
export async function deleteMockAdminUser(request: NextRequest, user: User, users: Map<string, User>, session: MockSession) {
  if (!isTrustedOrigin(request) || request.headers.get('X-CSRF-Token') !== session.csrf)
    return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
  if (request.nextUrl.search) return apiError(422, 'VALIDATION_FAILED', 'Yêu cầu xóa không hợp lệ.');
  const input = deleteUserInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return apiError(422, 'VALIDATION_FAILED', 'Lý do phải từ 5 đến 500 ký tự.');
  if (user.id === session.userId) return apiError(422, 'SELF_ACTION_FORBIDDEN', 'Không thể tự xóa tài khoản đang đăng nhập.');
  if (user.status === 'deleted') return apiError(409, 'ACCOUNT_ALREADY_DELETED', 'Tài khoản đã được xóa mềm.');
  if ((user.roles ?? [user.role]).includes('admin') && user.status === 'active'
    && ![...users.values()].some(other => other.id !== user.id && other.status === 'active' && (other.roles ?? [other.role]).includes('admin')))
    return apiError(409, 'LAST_ADMIN_FORBIDDEN', 'Không thể xóa quản trị viên hoạt động cuối cùng.');

  user.status = 'deleted';
  user.canUnlock = false;
  user.lockReason = undefined;
  user.lockedUntil = undefined;
  const account = getMockAccounts().get(user.id);
  if (account) account.user.status = 'deleted';
  for (const [id, active] of getRecruiterMockStore().sessions) {
    if (active.userId === user.id) getRecruiterMockStore().sessions.delete(id);
  }
  getAdminActivity().unshift({ id: randomUUID(), actorId: session.userId, actorName: session.userId ? users.get(session.userId)?.fullName : undefined,
    actorRole: 'admin', action: 'user.delete', targetId: user.id, targetType: 'user', occurredAt: new Date().toISOString(),
    result: 'success', metadata: { reason: input.data.reason } });
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } });
}
