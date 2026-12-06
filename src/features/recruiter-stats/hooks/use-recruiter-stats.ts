'use client';

import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { recruiterStatsKeys } from '../query-keys';
import { getOverview, getFunnel, getTimeseries } from '../services';
import type { SeriesQuery, StatsQuery } from '../schemas';

export function useRecruiterStats(filters: StatsQuery, chartQuery: SeriesQuery) {
    const { user } = useSession();
    const valid = !filters.from || !filters.to || filters.from <= filters.to;
    const enabled = valid && user?.role === 'recruiter';
    const overview = useQuery({
        queryKey: recruiterStatsKeys.overview(user?.id, filters),
        queryFn: ({ signal }) => getOverview(filters, signal),
        retry: false,
        enabled,
    });
    const funnel = useQuery({
        queryKey: recruiterStatsKeys.funnel(user?.id, filters),
        queryFn: ({ signal }) => getFunnel(filters, signal),
        retry: false,
        enabled,
    });
    const series = useQuery({
        queryKey: recruiterStatsKeys.series(user?.id, chartQuery),
        queryFn: ({ signal }) => getTimeseries(chartQuery, signal),
        retry: false,
        enabled: enabled && (!chartQuery.from || !chartQuery.to || chartQuery.from <= chartQuery.to),
    });

    return { overview, funnel, series };
}
