import type { SeriesQuery, StatsQuery } from './schemas';

export const recruiterStatsKeys = {
    all: ['recruiter-stats'] as const,
    overview: (userId: string | undefined, filters: StatsQuery) =>
        [...recruiterStatsKeys.all, 'overview', userId, filters] as const,
    funnel: (userId: string | undefined, filters: StatsQuery) =>
        [...recruiterStatsKeys.all, 'funnel', userId, filters] as const,
    series: (userId: string | undefined, filters: SeriesQuery) =>
        [...recruiterStatsKeys.all, 'series', userId, filters] as const,
};
