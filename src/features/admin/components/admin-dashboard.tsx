'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations, useFormatter } from 'next-intl';
import { UsersRound, Building2, BriefcaseBusiness, CreditCard, RefreshCw, ShieldCheck, Flag, ArrowUpRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { formatVND } from '@/lib/utils';
import { getAdminOverview, getAdminSeries, getAdminLogs } from '@/features/admin/services';
import { type Period, type Metric } from '@/features/admin/schemas';
import { adminKeys } from '@/features/admin/query-keys';

function DataState({ query, children }: { query: { isPending: boolean; error: unknown; refetch: () => unknown }; children: ReactNode }) {
  const t = useTranslations('Admin');
  if (query.isPending) return <div className="admin-skeleton" aria-busy="true" aria-label={t('loading')}><span /><span /><span /></div>;
  if (query.error) return <div className="admin-state" role="alert">{query.error instanceof ApiError && [401, 403].includes(query.error.status ?? 0) ? <><p>{t('sessionExpired')}</p><Link href="/admin/login">{t('backLogin')}</Link></> : <><p>{t('errors.generic')}</p><Button variant="outline" onClick={() => query.refetch()}>{t('retry')}</Button></>}</div>;
  return children;
}
export function AdminDashboard() {
  const t = useTranslations('Admin'); const f = useFormatter();
  const period: Period = {};
  const [metric, setMetric] = useState<Metric>('new_companies');
  const overview = useQuery({ queryKey: adminKeys.overview(period), queryFn: ({ signal }) => getAdminOverview(period, signal), retry: false });
  const series = useQuery({ queryKey: adminKeys.series(period, metric), queryFn: ({ signal }) => getAdminSeries(period, metric, signal), retry: false });
  const logs = useQuery({ queryKey: adminKeys.logs(period), queryFn: ({ signal }) => getAdminLogs(period, signal), retry: false });
  const data = overview.data; const points = series.data?.points ?? [];
  const cards = [{ key: 'candidates', value: data?.users?.candidates, Icon: UsersRound }, { key: data?.availableMetrics ? 'totalCompanies' : 'recruiters', value: data?.availableMetrics ? data.companies?.total : data?.users?.recruiters, Icon: Building2 }, { key: 'activeJobs', value: data?.jobs?.byStatus?.open, Icon: BriefcaseBusiness }] as const;
  const metrics = { new_companies: 'newCompanies', new_users: 'newUsers', applications: 'applications', jobs_posted: 'jobsPosted' } as const;
  function refresh() { void overview.refetch(); void series.refetch(); void logs.refetch(); }
  return <div className="admin-dashboard"><div className="admin-heading"><div><h1>{t('greeting')}</h1><p>{t('subtitle')}</p></div><div className="admin-heading-actions"><Button variant="outline" disabled={overview.isFetching || series.isFetching || logs.isFetching} onClick={refresh}><RefreshCw size={16} />{t('refresh')}</Button></div></div>
    <DataState query={overview}><section className="admin-cards" aria-label={t('dashboard')}>{cards.map(({ key, value, Icon }, index) => <article className={`admin-card${index === 0 ? ' featured' : ''}`} key={key}><span className="admin-card-icon"><Icon size={20} /></span><p>{t(key)}</p><strong>{value === undefined ? '—' : f.number(value)}</strong></article>)}</section></DataState>
    <div className="admin-dashboard-grid"><section className="admin-panel admin-chart"><div className="admin-section-heading"><h2>{t('chart')}</h2><label className="sr-only" htmlFor="admin-metric">{t('metric')}</label><select id="admin-metric" value={metric} onChange={event => setMetric(event.target.value as Metric)}>{Object.entries(metrics).filter(([value]) => !data?.availableMetrics || data.availableMetrics.includes(value as Metric)).map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}</select></div><DataState query={series}>{points.some(point => point.value > 0) ? <><div className="admin-chart-canvas" role="img" aria-label={t(metrics[metric])}><ResponsiveContainer width="100%" height="100%"><AreaChart data={points} margin={{ top: 20, right: 14, bottom: 0, left: -20 }}><defs><linearGradient id="admin-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--admin-accent)" stopOpacity={0.25} /><stop offset="100%" stopColor="var(--admin-accent)" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="var(--admin-border)" vertical={false} /><XAxis dataKey="date" tickFormatter={value => f.dateTime(new Date(`${value}T00:00:00+07:00`), { day: '2-digit', month: '2-digit' })} tickLine={false} axisLine={false} stroke="var(--admin-muted)" /><YAxis allowDecimals={false} tickLine={false} axisLine={false} stroke="var(--admin-muted)" /><Tooltip formatter={value => [f.number(Number(value)), t(metrics[metric])]} labelFormatter={value => f.dateTime(new Date(`${value}T00:00:00+07:00`), { day: '2-digit', month: '2-digit', year: 'numeric' })} /><Area type="monotone" dataKey="value" stroke="var(--admin-accent)" strokeWidth={3} fill="url(#admin-area)" isAnimationActive={false} /></AreaChart></ResponsiveContainer></div><details className="admin-chart-table"><summary>{t('chartTable')}</summary><table><thead><tr><th>{t('date')}</th><th>{t('value')}</th></tr></thead><tbody>{points.map(point => <tr key={point.date}><td>{f.dateTime(new Date(`${point.date}T00:00:00+07:00`), { day: '2-digit', month: '2-digit', year: 'numeric' })}</td><td>{f.number(point.value)}</td></tr>)}</tbody></table></details></> : <p className="admin-state">{t('empty')}</p>}</DataState></section>
    <div className="admin-side-column"><section className="admin-panel admin-tasks"><div className="admin-section-heading"><h2>{t('pending')}</h2><ArrowUpRight size={18} /></div><DataState query={overview}>{[{ label: 'pendingCompanies', value: data?.companies?.pending, Icon: Building2 }, { label: 'pendingJobs', value: data?.jobs?.byStatus?.pending_review, Icon: BriefcaseBusiness }, { label: 'pendingReports', value: data?.reports?.open, Icon: Flag }].map(({ label, value, Icon }) => <div className="admin-task" key={label}><span className="admin-task-icon"><Icon size={19} /></span><span>{t(label)}</span><strong>{value === undefined ? '—' : f.number(value)}</strong></div>)}</DataState></section><section className="admin-panel admin-revenue"><div className="admin-section-heading"><h2>{t('revenue')}</h2><CreditCard size={18} /></div><strong>{data?.revenue ? formatVND(data.revenue.total) : '—'}</strong><p>{data?.revenue ? t('revenuePaidNote') : t('revenueNote')}</p></section></div></div>
    <section className="admin-panel admin-activity"><div className="admin-section-heading"><h2>{t('recent')}</h2><HistoryIcon /></div><DataState query={logs}>{logs.data?.items.length ? <div className="admin-table-scroll"><table><thead><tr><th>{t('actor')}</th><th>{t('action')}</th><th>{t('time')}</th><th>{t('result')}</th></tr></thead><tbody>{logs.data.items.map(item => <tr key={item.id}><td><span className="admin-table-actor"><ShieldCheck size={16} />{item.actorName ?? t('role')}</span></td><td>{item.description || t(`actions.${item.action === 'anomaly.review' ? 'anomalyReview' : item.action === 'anomaly.dismiss' ? 'anomalyDismiss' : item.action === 'payment.reconcile' ? 'paymentReconcile' : item.action === 'catalog.create' ? 'catalogCreate' : item.action === 'catalog.update' ? 'catalogUpdate' : item.action === 'catalog.delete' ? 'catalogDelete' : item.action === 'report.start-review' ? 'reportReview' : item.action === 'report.resolve' ? 'reportResolve' : item.action === 'user.warn' ? 'userWarn' : item.action === 'company.verify' ? 'companyVerify' : item.action === 'company.reject' ? 'companyReject' : item.action === 'company.suspend' ? 'companySuspend' : item.action === 'company.restore' ? 'companyRestore' : item.action === 'user.lock' ? 'userLock' : item.action === 'user.unlock' ? 'userUnlock' : item.action === 'job.approve' ? 'jobApprove' : item.action === 'job.reject' ? 'jobReject' : item.action === 'job.lock' ? 'jobLock' : item.action === 'job.delete' ? 'jobDelete' : item.action === 'job.hide' ? 'jobHide' : 'other'}`)}</td><td>{f.dateTime(new Date(item.occurredAt), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td><span className={`admin-badge${item.result === 'failure' ? ' failed' : ''}`}>{t(item.result)}</span></td></tr>)}</tbody></table></div> : <p className="admin-state">{t('noActivity')}</p>}</DataState></section>
  </div>;
}
function HistoryIcon() { return <ShieldCheck size={18} aria-hidden="true" />; }





