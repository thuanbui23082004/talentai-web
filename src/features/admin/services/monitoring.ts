import { apiClient, ApiError } from '@/lib/api';
import {
  anomalyPageSchema,
  anomalyQuerySchema,
  anomalySummaryQuerySchema,
  anomalySummarySchema,
  systemLogPageSchema,
  systemLogQuerySchema,
  type AnomalyQuery,
  type AnomalySummaryQuery,
  type SystemLogQuery,
} from '@/features/admin/schemas/monitoring';

export async function getSystemLogs(query: SystemLogQuery = {}, signal?: AbortSignal) {
  const parsed = systemLogQuerySchema.parse(query);
  const result = await apiClient.GET('/admin/system-logs', {
    params: { query: parsed },
    signal,
  });
  if (result.error) {
    throw new ApiError('SYSTEM_LOGS_FAILED', result.response.status, result.error);
  }
  return systemLogPageSchema.parse(result.data);
}

export async function getAnomalies(query: AnomalyQuery = {}, signal?: AbortSignal) {
  const parsed = anomalyQuerySchema.parse(query);
  const result = await apiClient.GET('/admin/anomalies', {
    params: { query: parsed },
    signal,
  });
  if (result.error) {
    throw new ApiError('ANOMALIES_FAILED', result.response.status, result.error);
  }
  return anomalyPageSchema.parse(result.data);
}

export async function getAnomaliesSummary(
  query: AnomalySummaryQuery = {},
  signal?: AbortSignal,
) {
  const parsed = anomalySummaryQuerySchema.parse(query);
  const result = await apiClient.GET('/admin/anomalies/summary', {
    params: { query: parsed },
    signal,
  });
  if (result.error) {
    throw new ApiError('ANOMALIES_SUMMARY_FAILED', result.response.status, result.error);
  }
  return anomalySummarySchema.parse(result.data);
}
