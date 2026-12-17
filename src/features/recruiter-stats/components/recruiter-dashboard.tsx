'use client';

import Link from 'next/link';
import { type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { CalendarDays, PenLine, RefreshCw } from 'lucide-react';
import { PageTitle, PageDescription } from '@/components/shared/page-heading';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { JobCard, useRecruiterJobs } from '@/features/jobs';
import { useDashboard } from '../hooks/use-dashboard';
import { DashboardChart } from './dashboard-chart';
import { DashboardCalendar } from './dashboard-calendar';
import './statistics-dashboard.css';

function DashboardState({ query, children }: {
    query: { isPending: boolean; error: unknown; refetch: () => unknown };
    children: ReactNode;
}) {
    const t = useTranslations('RecruiterStats');
    if (query.isPending) return <div className="stats-skeleton" aria-busy="true" aria-label={t('loading')} />;
    if (query.error) {
        const status = query.error instanceof ApiError ? query.error.status : undefined;
        const message = status === 401 ? 'session' : status === 403 ? 'forbidden' : status === 404 ? 'company' : status === 422 ? 'invalid' : 'request';
        return <div className="stats-error" role="alert"><p>{message === 'company' ? t('companyMissing') : t(`errors.${message}`)}</p><Button variant="outline" onClick={() => void query.refetch()}>{t('retry')}</Button></div>;
    }
    return children;
}

export function RecruiterDashboard() {
    const t = useTranslations('RecruiterStats');
    const { summary, trends } = useDashboard('1m');
    const jobs = useRecruiterJobs();
    const activeJobs = (jobs.data?.items ?? []).filter(job => job.status === 'open');
    const cards = [
        { label: 'applications', value: summary.data?.totalApplications },
        { label: 'reviewing', value: summary.data?.reviewing },
        { label: 'hired', value: summary.data?.hired },
        { label: 'rejected', value: summary.data?.rejected },
    ] as const;
    const points = trends.data?.buckets.map(bucket => ({ date: bucket.date, value: bucket.count })) ?? [];
    const firstDate = points[0]?.date;
    const chartPeriod = firstDate && t('chartMonth', { month: firstDate.slice(5, 7), year: firstDate.slice(0, 4) });
    const refreshing = summary.isFetching || trends.isFetching || jobs.isFetching;
    function refresh() {
        void summary.refetch();
        void trends.refetch();
        void jobs.refetch();
    }
    return <div className="stats-dashboard dashboard-figma">
        <header className="dashboard-page-heading">
            <div><PageTitle>{t('heading')}</PageTitle><PageDescription>{t('dashboardDescription')}</PageDescription></div>
            <Button variant="outline" disabled={refreshing} onClick={refresh}><RefreshCw size={16} aria-hidden="true" />{t('refresh')}</Button>
        </header>
        <div className="dashboard-figma-grid"><div className="dashboard-main-column">
            <section aria-label={t('overview')}><DashboardState query={summary}>
                <div className="stats-cards">{cards.map((card, index) => <article className={`stat-card${index === 0 ? ' featured' : ''}`} key={card.label}>
                    <span className="dashboard-stat-label">{t(card.label)}</span><strong>{card.value === undefined ? t('noRate') : new Intl.NumberFormat('vi-VN').format(card.value)}</strong>
                </article>)}</div>
            </DashboardState></section>
            <section className="recruiter-panel dashboard-chart-panel" aria-label={t('applicationChart')}>
                <div className="dashboard-section-title">
                    <div className="dashboard-chart-title">
                        <div className="dashboard-chart-heading-row"><h2>{t('applicationChart')}</h2>
                            {trends.isSuccess && <span className="dashboard-count-chip">{t('chartCount', { count: trends.data.totalApplications })}</span>}
                        </div>
                        {trends.isSuccess && chartPeriod && <p className="dashboard-chart-subtitle"><CalendarDays size={14} aria-hidden="true" /><span>{chartPeriod} · {t('chartDaily')}</span></p>}
                    </div>
                </div>
                <DashboardState query={trends}>
                    <DashboardChart points={points} label={t('applicationChart')} interval="day" />
                    {points.length > 0 && trends.data?.totalApplications === 0 && <p className="stats-empty">{t('empty')}</p>}
                </DashboardState>
            </section>
            <section className="dashboard-open-jobs" aria-label={t('activeJobs')}>
                <div className="dashboard-section-title"><h2>{t('activeJobs')}</h2><Link href="/recruiter/jobs">{t('viewAll')}</Link></div>
                <DashboardState query={jobs}>{activeJobs.length ? <div className="dashboard-job-cards">{activeJobs.slice(0, 2).map(job => <JobCard key={job.id} job={job} variant="recruiter" footer={<Link href={`/recruiter/jobs/${job.id}`}>{t('manageJob')}</Link>} />)}</div> : <p className="stats-empty">{t('noActiveJobs')}</p>}</DashboardState>
            </section>
        </div><aside className="dashboard-side-column">
            <DashboardCalendar />
            <section className="recruiter-panel dashboard-hiring">
                <h2>{t('startHiring')}</h2>
                <Link className="dashboard-compose" href="/recruiter/jobs/new"><PenLine size={16} aria-hidden="true" />{t('compose')}</Link>
                <div className="dashboard-hiring-divider" />
                <Link className="dashboard-find-candidates" href="/recruiter/candidates">{t('findCandidates')}</Link>
                <p>{t('hiringDescription')}</p>
            </section>
        </aside></div>
    </div>;
}
