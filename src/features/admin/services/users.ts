import { z } from 'zod';
import { apiClient, ApiError } from '@/lib/api';
import { adminWorkspaceHeaders } from '@/lib/api/workspace';
import { managedUserSchema, userPageSchema, userRolesInputSchema, adminDeleteUserRequestSchema, moderationInputSchema as reasonSchema } from '@/features/admin/schemas/users';
import { logsSchema } from '@/features/admin/schemas';

export { adminDeleteUserRequestSchema } from '@/features/admin/schemas/users';

export async function deleteAdminUser(userId: string, reason: string) {
  const request = adminDeleteUserRequestSchema.parse({ userId, reason });
  const csrf = await apiClient.GET('/auth/csrf', { headers: adminWorkspaceHeaders });
  if (csrf.error) throw new ApiError('ADMIN_SESSION_FAILED', csrf.response.status, csrf.error);
  const csrfToken = z.object({ csrfToken: z.string() }).parse(csrf.data).csrfToken;
  const result = await apiClient.DELETE('/admin/users/{userId}', {
    params: { path: { userId: request.userId } },
    body: { reason: request.reason },
    headers: { ...adminWorkspaceHeaders, 'X-CSRF-Token': csrfToken },
  });
  if (result.error) throw new ApiError('ADMIN_USER_DELETE_FAILED', result.response.status, result.error);
  if (result.response.status !== 204) throw new ApiError('ADMIN_USER_DELETE_UNCONFIRMED', 503, 'SERVICE_UNAVAILABLE');
}

export async function getManagedUsers(signal?: AbortSignal) {
  // Compatibility helper; the existing list screen uses getManagedUsersPage for server-side filters.
  const users = [];
  let page = 1, pages = 1;
  do {
    const result = await apiClient.GET('/admin/users', { params: { query: { page, pageSize: 100, sort: 'newest' } }, signal });
    if (result.error) throw new ApiError('ADMIN_USERS_FAILED', result.response.status, result.error);
    const data = userPageSchema.parse(result.data);
    users.push(...data.items.filter(user => user.role !== 'admin'));
    pages = data.meta.totalPages; page++;
  } while (page <= pages);
  return users;
}

export async function getManagedUser(userId: string, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/users/{userId}', { params: { path: { userId } }, signal });
  if (result.error) throw new ApiError('ADMIN_USER_FAILED', result.response.status, result.error);
  return managedUserSchema.parse(result.data);
}

export async function getUserActivity(userId: string, signal?: AbortSignal) {
  const items: z.infer<typeof logsSchema>['items'] = [];
  for (let page = 1; page <= 100; page++) {
    const result = await apiClient.GET('/admin/users/{userId}/activity', { params: { path: { userId }, query: { page, pageSize: 100 } }, signal });
    if (result.error) throw new ApiError('ADMIN_USER_HISTORY_FAILED', result.response.status, result.error);
    const data = logsSchema.extend({ meta: z.object({ totalPages: z.number().int().nonnegative() }).optional() }).parse(result.data);
    items.push(...data.items);
    if (!data.meta || page >= data.meta.totalPages) return { items };
  }
  throw new ApiError('ADMIN_USER_HISTORY_FAILED', 503);
}

export async function changeUserAccess(userId: string, action: 'lock' | 'unlock', input: z.infer<typeof reasonSchema>) {
  const { reason } = reasonSchema.parse(input);
  const csrf = await apiClient.GET('/auth/csrf', { headers: adminWorkspaceHeaders });
  if (csrf.error) throw new ApiError('ADMIN_SESSION_FAILED', csrf.response.status, csrf.error);
  const token = z.object({ csrfToken: z.string() }).parse(csrf.data).csrfToken;
  const options = { params: { path: { userId } }, headers: { ...adminWorkspaceHeaders, 'X-CSRF-Token': token } };
  const result = action === 'lock'
    ? await apiClient.POST('/admin/users/{userId}/lock', { ...options, body: { reason } })
    : await apiClient.POST('/admin/users/{userId}/unlock', { ...options, body: { note: reason } });
  if (result.error) throw new ApiError('ADMIN_USER_UPDATE_FAILED', result.response.status, result.error);
  return managedUserSchema.parse(result.data);
}

export type UserListFilters = { q?: string; role?: 'candidate'|'recruiter'|'admin'; status?: 'active'|'locked'|'deleted'; page: number; pageSize: number };

export async function getManagedUsersPage(filters: UserListFilters, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/users', { params: { query: { ...filters, sort: 'newest' } }, signal });
  if (result.error) throw new ApiError('ADMIN_USERS_FAILED', result.response.status, result.error);
  return userPageSchema.parse(result.data);
}

export async function updateUserRoles(userId: string, input: z.infer<typeof userRolesInputSchema>) {
  const body = userRolesInputSchema.parse(input);
  const csrf = await apiClient.GET('/auth/csrf', { headers: adminWorkspaceHeaders });
  if (csrf.error) throw new ApiError('ADMIN_SESSION_FAILED', csrf.response.status, csrf.error);
  const token = z.object({ csrfToken: z.string() }).parse(csrf.data).csrfToken;
  const result = await apiClient.PUT('/admin/users/{userId}/role', { params: { path: { userId } }, headers: { ...adminWorkspaceHeaders, 'X-CSRF-Token': token }, body });
  if (result.error) throw new ApiError('ADMIN_ROLE_UPDATE_FAILED', result.response.status, result.error);
  return managedUserSchema.parse(result.data);
}
