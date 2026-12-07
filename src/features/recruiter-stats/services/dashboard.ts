import { apiClient, ApiError, ensureApiSession } from '@/lib/api';
import { dashboardSummarySchema, dashboardTrendsSchema, type DashboardPeriod } from '@/lib/api/recruiter-dashboard-schemas';

export async function getDashboardSummary(signal?: AbortSignal) {
    await ensureApiSession();
    const result = await apiClient.GET('/recruiter/dashboard/summary', { signal });
    if (result.error) throw new ApiError('Dashboard request failed', result.response.status, result.error);
    return dashboardSummarySchema.parse(result.data);
}

export async function getDashboardTrends(period: DashboardPeriod, signal?: AbortSignal) {
    await ensureApiSession();
    const result = await apiClient.GET('/recruiter/dashboard/application-trends', { params: { query: { period } }, signal });
    if (result.error) throw new ApiError('Dashboard request failed', result.response.status, result.error);
    return dashboardTrendsSchema.parse(result.data);
}
