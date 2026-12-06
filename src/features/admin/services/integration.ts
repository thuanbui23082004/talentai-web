import { apiClient, ApiError } from '@/lib/api';
import { adminIntegrationSchema } from '@/features/admin/schemas/integration';

export async function getAdminIntegration(signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/integration', { signal });
  if (result.error) throw new ApiError('ADMIN_INTEGRATION_FAILED', result.response.status, result.error);
  return adminIntegrationSchema.parse(result.data);
}
