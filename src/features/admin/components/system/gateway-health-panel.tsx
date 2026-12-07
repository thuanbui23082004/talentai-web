'use client';
import { useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { Activity, Database, Server } from 'lucide-react';
import { adminKeys } from '@/features/admin/query-keys';
import { getHealthSnapshot } from '@/features/admin/services/expansion';
import { ContentState } from '../content/content-shared';
export function GatewayHealthPanel() {
  const t = useTranslations('AdminMonitoring'), f = useFormatter();
  const query = useQuery({ queryKey: adminKeys.monitoringHealth, queryFn: ({ signal }) => getHealthSnapshot(signal), retry: false, staleTime: 15000, refetchOnWindowFocus: false });
  const rows = query.data?.services ?? [];
  const up = rows.filter(row => row.status === 'UP').length;
  return <section className="admin-monitoring-panel admin-health-panel" aria-labelledby="gateway-health-title">
    <header className="admin-monitoring-section-heading">
      <div><h2 id="gateway-health-title"><Activity size={20} aria-hidden="true" />{t('healthTitle')}</h2><p>{t('healthDescription')}</p></div>
      {query.data && !query.error && <span className="admin-health-count" aria-live="polite">{t('healthCount', { up, total: rows.length })}</span>}
    </header>
    <ContentState pending={query.isPending} error={query.error} retry={query.refetch} />
    {query.data && !query.error && <>
      <div className="admin-health-grid">{rows.map(row => {
        const Icon = row.id === 'gateway' ? Server : Database;
        return <article className="admin-health-card" key={row.id} data-health={row.status}>
          <div className="admin-health-card-heading"><span className="admin-health-icon"><Icon size={22} aria-hidden="true" /></span><div><h3>{row.name}</h3><p>{t(row.id === 'gateway' ? 'gatewayDescription' : 'redisDescription')}</p></div></div>
          <span className="admin-health-status"><span aria-hidden="true" />{t(`healthStatuses.${row.status}`)}</span>
          <dl><div><dt>{t('responseTime')}</dt><dd>{row.responseTimeMs === undefined ? t('noSeparateMeasurement') : `${f.number(row.responseTimeMs)} ms`}</dd></div><div><dt>{t('checkedAt')}</dt><dd>{f.dateTime(new Date(row.checkedAt), { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</dd></div></dl>
        </article>;
      })}</div>
      <p className="admin-monitoring-note">{t('healthScope')}</p>
    </>}
  </section>;
}
