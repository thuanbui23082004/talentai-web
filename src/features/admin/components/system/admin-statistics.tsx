'use client';
import Link from 'next/link';
import { StatusBreakdownPanel, BusinessStatisticsPanel } from './status-breakdown-panel';
import { useState, type ReactNode } from 'react';
import { useTranslations, useFormatter } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RefreshCw } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { type Period } from '@/features/admin/schemas';
import { statisticsMetrics, statisticsIntervals, statisticsPeriodFormSchema, type StatisticsMetric, type StatisticsInterval } from '@/features/admin/schemas/statistics';
import { useAdminStatistics } from '@/features/admin/hooks/use-admin-statistics';
import './admin-statistics.css';

type QueryState = { isPending: boolean; error: unknown; refetch: () => unknown };
function StatisticsState({ query, children, empty = false }: { query: QueryState; children: ReactNode; empty?: boolean }) {
  const t = useTranslations('AdminStatistics');
  if (query.isPending) return <div className="admin-skeleton" aria-busy="true" aria-label={t('loading')}><span /><span /><span /></div>;
  if (query.error) return <div className="admin-state" role="alert">{query.error instanceof ApiError && [401, 403].includes(query.error.status ?? 0) ? <><p>{t('session')}</p><Link href="/admin/login">{t('login')}</Link></> : <><p>{query.error instanceof ApiError && query.error.status === 503 ? 'Chưa có dữ liệu thống kê cho mục này.' : t('failed')}</p><Button variant="outline" onClick={() => query.refetch()}>{t('retry')}</Button></>}</div>;
  return empty ? <p className="admin-state">{t('empty')}</p> : children;
}
export function AdminStatistics() {
  const t = useTranslations('AdminStatistics'), f = useFormatter();
  const [period, setPeriod] = useState<Period>({}), [metric, setMetric] = useState<StatisticsMetric>('new_companies'), [interval, setInterval] = useState<StatisticsInterval>('day');
  const form = useForm<{ from: string; to: string }>({ resolver: zodResolver(statisticsPeriodFormSchema), mode: 'onChange', defaultValues: { from: '', to: '' } });
  const queries = useAdminStatistics(period, metric, interval), { overview, breakdown, series, system } = queries;
  const number = (value: number | undefined) => value === undefined ? t('unavailable') : f.number(value, { maximumFractionDigits: 2 });
  const date = (value: string) => f.dateTime(new Date(`${value}T00:00:00+07:00`), { day: '2-digit', month: '2-digit', year: 'numeric' });
  const data = overview.data, points = series.data?.points ?? [];
  const metrics = system.data;
  const systemRows = [
    ...(metrics?.source === 'gateway' ? [
      { key: 'requestCount', value: metrics.requestCount, unit: 'number' },
      { key: 'serverErrorCount', value: metrics.serverErrorCount, unit: 'number' },
      { key: 'averageLatencyMs', value: metrics.averageLatencyMs, unit: 'milliseconds' },
    ] : []),
    ...(['uptimePercent', 'apiErrorRate', 'p95LatencyMs', 'concurrentUsers', 'aiQueueDepth', 'aiAverageProcessingMs'] as const).map(key => ({ key, value: metrics?.[key], unit: key.endsWith('Ms') ? 'milliseconds' : key === 'uptimePercent' || key === 'apiErrorRate' ? 'percent' : 'number' })),
  ].filter(row => row.value !== undefined);
  return <div className="admin-users-page admin-statistics-page">
    <div className="admin-users-heading"><div><h1>{t('title')}</h1><p>{t('subtitle')}</p></div><Button variant="outline" disabled={Object.values(queries).some(query => query.isFetching)} onClick={() => { Object.values(queries).forEach(query => void query.refetch()); }}><RefreshCw size={16} aria-hidden="true" />{t('refresh')}</Button></div>
    <StatusBreakdownPanel query={breakdown} />
    <section className="admin-statistics-section admin-statistics-trend" aria-labelledby="statistics-trend"><div className="admin-section-heading"><h2 id="statistics-trend">{t('trend')}</h2><div className="admin-statistics-selects"><label htmlFor="statistics-metric">{t('metric')}<select id="statistics-metric" aria-label={t('metric')} value={metric} onChange={event => setMetric(event.target.value as StatisticsMetric)}>{statisticsMetrics.filter(value => !data?.availableMetrics || data.availableMetrics.some(supported => supported === value)).map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label><label htmlFor="statistics-interval">{t('interval')}<select id="statistics-interval" aria-label={t('interval')} value={interval} onChange={event => setInterval(event.target.value as StatisticsInterval)}>{statisticsIntervals.map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label></div></div>
    <form className="admin-statistics-filters" aria-label={t('period')} onSubmit={form.handleSubmit(value => setPeriod({ from: value.from || undefined, to: value.to || undefined }))}><div className="admin-user-filters"><label htmlFor="statistics-from">{t('from')}<Input id="statistics-from" type="date" {...form.register('from')} /></label><label htmlFor="statistics-to">{t('to')}<Input id="statistics-to" type="date" aria-invalid={!form.formState.isValid} aria-describedby={!form.formState.isValid ? 'statistics-date-error' : undefined} {...form.register('to')} /></label><Button type="submit" disabled={!form.formState.isValid}>{t('apply')}</Button><Button type="button" variant="ghost" onClick={() => { form.reset({ from: '', to: '' }); setPeriod({}); }}>{t('all')}</Button></div>{!form.formState.isValid && form.formState.isDirty && <p id="statistics-date-error" className="admin-error" role="alert">{t('dateOrder')}</p>}<p className="admin-content-muted" role="status">{t('applied', { from: period.from ? date(period.from) : t('noStart'), to: period.to ? date(period.to) : t('noEnd') })}</p></form>
<StatisticsState query={series} empty={!points.length}>
      <p className="admin-statistics-total">{t(metric)} · {t('seriesTotal')}: <strong>{number(points.reduce((sum, point) => sum + point.value, 0))}</strong></p>
      <div className="admin-chart-canvas" role="img" aria-label={t(metric)}><ResponsiveContainer width="100%" height="100%"><AreaChart data={points} margin={{ top: 20, right: 12, bottom: 0, left: -20 }}><CartesianGrid stroke="var(--admin-border)" vertical={false} /><XAxis dataKey="date" tickFormatter={value => date(String(value))} tickLine={false} axisLine={false} stroke="var(--admin-muted)" /><YAxis allowDecimals={false} tickLine={false} axisLine={false} stroke="var(--admin-muted)" /><Tooltip formatter={value => [number(Number(value)), t(metric)]} labelFormatter={value => date(String(value))} /><Area type="linear" dataKey="value" stroke="var(--admin-accent)" strokeWidth={3} fill="var(--admin-soft)" dot={{ r: 4 }} isAnimationActive={false} /></AreaChart></ResponsiveContainer></div>{interval === 'week' && <p className="admin-content-muted">{t('bucketHint')}</p>}
      <details className="admin-chart-table"><summary>{t('dataTable')}</summary><div className="admin-table-scroll"><table><thead><tr><th scope="col">{t('date')}</th><th scope="col">{t(metric)}</th></tr></thead><tbody>{points.map(point => <tr key={point.date}><td>{date(point.date)}</td><td>{number(point.value)}</td></tr>)}</tbody></table></div></details>
    </StatisticsState></section>
    <div className="admin-statistics-secondary">
      {breakdown.data && !breakdown.error && <BusinessStatisticsPanel query={breakdown} />}
      <section className="admin-statistics-section admin-statistics-performance" aria-labelledby="statistics-system">
        <h2 id="statistics-system">{t('system')}</h2>
        <p className="admin-statistics-caption">{t(metrics?.source === 'gateway' ? 'gatewayLifetime' : 'systemHint')}</p>
        <StatisticsState query={system} empty={!systemRows.length}>
          <dl className="admin-statistics-system">{systemRows.map(row => <div key={row.key}><dt>{t(row.key)}</dt><dd>{row.unit === 'number' ? number(row.value) : t(row.unit, { value: number(row.value) })}</dd></div>)}</dl>
          {metrics?.lastBackupAt && <p className="admin-statistics-caption">{t('lastBackupAt')}: {f.dateTime(new Date(metrics.lastBackupAt), { dateStyle: 'medium', timeStyle: 'short' })}</p>}
          {metrics?.collectedAt && <p className="admin-statistics-caption">{t('collectedLabel', { time: f.dateTime(new Date(metrics.collectedAt), { dateStyle: 'medium', timeStyle: 'short' }) })}</p>}
        </StatisticsState>
      </section>
    </div>
  </div>;
}
