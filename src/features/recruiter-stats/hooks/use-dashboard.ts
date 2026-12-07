'use client';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import type { DashboardPeriod } from '@/lib/api/recruiter-dashboard-schemas';
import { getDashboardSummary, getDashboardTrends } from '../services/dashboard';
import { dashboardKeys } from '../query-keys';

export function useDashboard(period: DashboardPeriod) {
    const { user } = useSession();
    const enabled = user?.role === 'recruiter';
    const summary = useQuery({ queryKey: dashboardKeys.summary(user?.id, user?.companyId), queryFn: ({ signal }) => getDashboardSummary(signal), enabled, retry: false });
    const trends = useQuery({ queryKey: dashboardKeys.trends(user?.id, user?.companyId, period), queryFn: ({ signal }) => getDashboardTrends(period, signal), enabled, retry: false });
    return { summary, trends };
}
