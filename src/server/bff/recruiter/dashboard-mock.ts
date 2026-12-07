import { getRecruiterMockStore } from './mock-store';
import { getRecruiterApplicationStore } from './application-store';
import { dashboardMockTime } from '@/mocks/fixtures/recruiter-dashboard';
import type { DashboardPeriod } from '@/lib/api/recruiter-dashboard-schemas';

export function mockDashboard(companyId: string | undefined, period: DashboardPeriod) {
    const jobs = getRecruiterMockStore().jobs.filter(job => job.company.id === companyId);
    const apps = getRecruiterApplicationStore().filter(app => jobs.some(job => job.id === app.jobId));
    const summary = {
        totalApplications: apps.length,
        reviewing: apps.filter(app => app.status === 'reviewing').length,
        hired: apps.filter(app => app.status === 'hired').length,
        rejected: apps.filter(app => app.status === 'rejected').length,
    };
    const dates = apps.map(app => new Date(Date.parse(app.appliedAt) + 7 * 3600000).toISOString().slice(0, 10))
        .filter(date => date <= dashboardMockTime.slice(0, 10)).sort();
    const months = { '1m': 1, '2m': 2, '3m': 3, '6m': 6, '1y': 12, all: 1 }[period];
    const start = period === 'all' ? `${(dates[0] ?? '2026-12-07').slice(0, 7)}-01`
        : new Date(Date.UTC(2026, 12 - months, 1)).toISOString().slice(0, 10);
    const buckets: { date: string; count: number }[] = [];
    const cursor = new Date(`${start}T00:00:00Z`);
    while (cursor.toISOString().slice(0, 10) <= '2026-12-07') {
        const date = cursor.toISOString().slice(0, 10);
        buckets.push({ date, count: dates.filter(value => period === '1m' ? value === date : value.slice(0, 7) === date.slice(0, 7)).length });
        if (period === '1m') cursor.setUTCDate(cursor.getUTCDate() + 1);
        else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    return { summary, trends: { period, interval: period === '1m' ? 'day' as const : 'month' as const,
        timezone: 'Asia/Ho_Chi_Minh' as const, from: new Date(Date.parse(`${start}T00:00:00+07:00`)).toISOString(),
        to: dashboardMockTime, buckets, totalApplications: buckets.reduce((sum, bucket) => sum + bucket.count, 0) } };
}
