import { apiClient, ApiError } from '@/lib/api';
import { healthSnapshotSchema, administrativeLocationsSchema, statusBreakdownSchema } from '../schemas/expansion';
import { catalogItemSchema, type CatalogType } from '../schemas/content';
export async function getHealthSnapshot(signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/monitoring/health', { signal });
  if (result.error) throw new ApiError('ADMIN_MONITORING_FAILED', result.response.status, result.error);
  return healthSnapshotSchema.parse(result.data);
}
export async function getStatusBreakdown(signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/stats/breakdown', { signal });
  if (result.error) throw new ApiError('ADMIN_STATISTICS_FAILED', result.response.status, result.error);
  return statusBreakdownSchema.parse(result.data);
}
export async function getAdministrativeLocations(parentId?: string, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/catalog/administrative-locations', { params: { query: { parentId } }, signal });
  if (result.error) throw new ApiError('ADMIN_LOCATIONS_FAILED', result.response.status, result.error);
  return administrativeLocationsSchema.parse(result.data);
}
export async function getCatalogItem(catalogType: CatalogType, itemId: string, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/catalog/{catalogType}/{itemId}', { params: { path: { catalogType, itemId } }, signal });
  if (result.error) throw new ApiError('CATALOG_FAILED', result.response.status, result.error);
  const item = catalogItemSchema.parse(result.data);
  if (item.id !== itemId || item.type !== catalogType) throw new ApiError('CATALOG_FAILED', 503);
  return item;
}
