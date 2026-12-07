import { z } from 'zod';
import type { components } from './generated/schema';

export const dashboardPeriods = ['1m', '2m', '3m', '6m', '1y', 'all'] as const;
export const dashboardPeriodSchema = z.enum(dashboardPeriods);
export type DashboardPeriod = z.infer<typeof dashboardPeriodSchema>;
const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

export const dashboardSummarySchema = z.object({
    totalApplications: count, reviewing: count, hired: count, rejected: count,
}).refine(row => row.reviewing + row.hired + row.rejected <= row.totalApplications) satisfies z.ZodType<components['schemas']['RecruiterDashboardSummary']>;

export const dashboardTrendsSchema = z.object({
    period: dashboardPeriodSchema,
    interval: z.enum(['day', 'month']),
    timezone: z.literal('Asia/Ho_Chi_Minh'),
    from: z.iso.datetime({ offset: true }),
    to: z.iso.datetime({ offset: true }),
    totalApplications: count,
    buckets: z.array(z.object({ date: z.iso.date(), count })),
}).refine(row => row.buckets.reduce((sum, bucket) => sum + bucket.count, 0) === row.totalApplications
    && row.interval === (row.period === '1m' ? 'day' : 'month')
    && Date.parse(row.from) < Date.parse(row.to)
    && row.buckets.every((bucket, index) => index === 0 || bucket.date > row.buckets[index - 1].date)) satisfies z.ZodType<components['schemas']['RecruiterDashboardTrends']>;
