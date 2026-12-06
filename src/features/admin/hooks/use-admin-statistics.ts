'use client';
import { useQuery } from '@tanstack/react-query';
import { adminKeys } from '@/features/admin/query-keys';
import { getAdminOverview } from '@/features/admin/services';
import { getStatusBreakdown } from '@/features/admin/services/expansion';
import { getStatisticsSeries, getSystemMetrics } from '@/features/admin/services/statistics';
import type { Period } from '@/features/admin/schemas';
import type { StatisticsMetric, StatisticsInterval } from '@/features/admin/schemas/statistics';
export function useAdminStatistics(period: Period, metric: StatisticsMetric, interval: StatisticsInterval) {
  const overview = useQuery({ queryKey: adminKeys.overview({}), queryFn: ({ signal }) => getAdminOverview({}, signal), retry: false });
  const breakdown = useQuery({ queryKey: adminKeys.statusBreakdown, queryFn: ({ signal }) => getStatusBreakdown(signal), retry: false, staleTime: 60000, refetchOnWindowFocus: false });
  const series = useQuery({ queryKey: adminKeys.statisticsSeries(period, metric, interval), queryFn: ({ signal }) => getStatisticsSeries(period, metric, interval, signal), retry: false });
  const system = useQuery({ queryKey: adminKeys.systemMetrics, queryFn: ({ signal }) => getSystemMetrics(signal), retry: false });
  return { overview, breakdown, series, system };
}
