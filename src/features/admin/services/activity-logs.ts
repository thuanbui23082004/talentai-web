import { apiClient, ApiError } from '@/lib/api';
import { activityLogSchema, activityPageSchema } from '@/features/admin/schemas/activity-logs';
export async function getAdminActivityLogs(signal?: AbortSignal) {
  const items = []; let page = 1, pages = 1;
  do {
    const result = await apiClient.GET('/admin/activity-logs', { params: { query: { role: 'admin', page, pageSize: 100 } }, signal });
    if (result.error) throw new ApiError('ADMIN_ACTIVITY_FAILED', result.response.status, result.error);
    const data = activityPageSchema.parse(result.data); items.push(...data.items); pages = data.meta.totalPages; page++;
  } while (page <= pages);
  return items.filter(item => item.actorRole === 'admin');
}

export async function getAdminActivityLog(logId: string, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/activity-logs/{logId}', { params: { path: { logId } }, signal });
  if (result.error) throw new ApiError('ADMIN_ACTIVITY_DETAIL_FAILED', result.response.status, result.error);
  return activityLogSchema.parse(result.data);
}
