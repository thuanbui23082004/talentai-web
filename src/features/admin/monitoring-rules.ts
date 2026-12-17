import { z } from 'zod';
import {
  anomalySeverities,
  anomalyTypes,
  logCategories,
  logLevels,
  type AnomalyQuery,
  type AnomalySummaryQuery,
  type SystemLogQuery,
} from '@/features/admin/schemas/monitoring';

export const monitoringDateRangeSchema = z
  .object({
    from: z.union([z.literal(''), z.iso.date()]),
    to: z.union([z.literal(''), z.iso.date()]),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'dateOrder',
  });

export const monitoringStatusCodeInputSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || (/^\d{3}$/.test(value) && Number(value) >= 100 && Number(value) <= 599),
    { message: 'invalidStatusCode' },
  );

export type MonitoringFilters = {
  keyword: string;
  service: string;
  level: string;
  category: string;
  statusCode: string;
  severity: string;
  type: string;
  from: string;
  to: string;
};

export const INITIAL_MONITORING_FILTERS: MonitoringFilters = {
  keyword: '',
  service: '',
  level: '',
  category: '',
  statusCode: '',
  severity: '',
  type: '',
  from: '',
  to: '',
};

// Convert VN local date inputs (YYYY-MM-DD) into inclusive ISO-8601 bounds with +07:00 offset.
export function toStartOfDayIso(day: string): string | undefined {
  return day ? `${day}T00:00:00.000+07:00` : undefined;
}

export function toEndOfDayIso(day: string): string | undefined {
  return day ? `${day}T23:59:59.999+07:00` : undefined;
}

export function buildSystemLogQuery(filters: MonitoringFilters, page: number, pageSize = 10): SystemLogQuery {
  const keyword = filters.keyword.trim();
  const service = filters.service.trim();
  const statusText = filters.statusCode.trim();
  const statusCode = monitoringStatusCodeInputSchema.safeParse(statusText).success && statusText
    ? Number(statusText)
    : undefined;
  return {
    ...(logLevels.includes(filters.level as (typeof logLevels)[number])
      ? { level: filters.level as (typeof logLevels)[number] }
      : {}),
    ...(logCategories.includes(filters.category as (typeof logCategories)[number])
      ? { category: filters.category as (typeof logCategories)[number] }
      : {}),
    ...(service ? { service } : {}),
    ...(statusCode !== undefined ? { statusCode } : {}),
    ...(keyword ? { keyword } : {}),
    ...(toStartOfDayIso(filters.from) ? { from: toStartOfDayIso(filters.from) } : {}),
    ...(toEndOfDayIso(filters.to) ? { to: toEndOfDayIso(filters.to) } : {}),
    page,
    pageSize,
  };
}

export function buildAnomalyQuery(filters: MonitoringFilters, page: number, pageSize = 10): AnomalyQuery {
  const keyword = filters.keyword.trim();
  const service = filters.service.trim();
  return {
    ...(anomalySeverities.includes(filters.severity as (typeof anomalySeverities)[number])
      ? { severity: filters.severity as (typeof anomalySeverities)[number] }
      : {}),
    ...(anomalyTypes.includes(filters.type as (typeof anomalyTypes)[number])
      ? { type: filters.type as (typeof anomalyTypes)[number] }
      : {}),
    ...(service ? { service } : {}),
    ...(keyword ? { keyword } : {}),
    ...(toStartOfDayIso(filters.from) ? { from: toStartOfDayIso(filters.from) } : {}),
    ...(toEndOfDayIso(filters.to) ? { to: toEndOfDayIso(filters.to) } : {}),
    page,
    pageSize,
  };
}

export function buildAnomalySummaryQuery(filters: MonitoringFilters): AnomalySummaryQuery {
  const service = filters.service.trim();
  return {
    ...(service ? { service } : {}),
    ...(toStartOfDayIso(filters.from) ? { from: toStartOfDayIso(filters.from) } : {}),
    ...(toEndOfDayIso(filters.to) ? { to: toEndOfDayIso(filters.to) } : {}),
  };
}

const uuidCheck = z.guid();
export function isUuidActor(actorId?: string): actorId is string {
  return Boolean(actorId && uuidCheck.safeParse(actorId).success);
}
