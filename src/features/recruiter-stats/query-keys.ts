import type { SeriesQuery, StatsQuery } from './schemas';
import type { DashboardPeriod } from '@/lib/api/recruiter-dashboard-schemas';

export const dashboardKeys = {
    scope: (userId?: string, companyId?: string) => ['recruiter-dashboard', userId, companyId] as const,
    summary: (userId?: string, companyId?: string) => [...dashboardKeys.scope(userId, companyId), 'summary'] as const,
    trends: (userId: string | undefined, companyId: string | undefined, period: DashboardPeriod) => [...dashboardKeys.scope(userId, companyId), 'trends', period] as const,
};

export const recruiterStatsKeys = {
    all: ['recruiter-stats'] as const,
    overview: (userId: string | undefined, filters: StatsQuery) =>
        [...recruiterStatsKeys.all, 'overview', userId, filters] as const,
    funnel: (userId: string | undefined, filters: StatsQuery) =>
        [...recruiterStatsKeys.all, 'funnel', userId, filters] as const,
    series: (userId: string | undefined, filters: SeriesQuery) =>
        [...recruiterStatsKeys.all, 'series', userId, filters] as const,
};
