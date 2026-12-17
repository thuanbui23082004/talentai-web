'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { RefreshCw, Unplug } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { adminKeys } from '@/features/admin/query-keys';
import {
  getAnomalies,
  getAnomaliesSummary,
  getSystemLogs,
} from '@/features/admin/services/monitoring';
import {
  anomalySeverities,
  anomalyTypes,
  logCategories,
  logLevels,
  type AnomalyAlert,
  type SystemLog,
} from '@/features/admin/schemas/monitoring';
import {
  buildAnomalyQuery,
  buildAnomalySummaryQuery,
  buildSystemLogQuery,
  INITIAL_MONITORING_FILTERS,
  isUuidActor,
  monitoringDateRangeSchema,
  monitoringStatusCodeInputSchema,
  type MonitoringFilters,
} from '@/features/admin/monitoring-rules';
import { ContentState } from '@/features/admin/components/content/content-shared';
import { AdminDetailDialog } from '../admin-detail-dialog';
import { GatewayHealthPanel } from './gateway-health-panel';
import './admin-monitoring.css';

const PAGE_SIZE = 10;
const KNOWN_SERVICES = [
  'api-gateway',
  'auth-service',
  'company-service',
  'job-posting-service',
  'application-service',
  'profile-service',
  'payment-service',
  'notification-service',
  'ai-service',
] as const;

export function AdminMonitoring() {
  const t = useTranslations('AdminMonitoring');
  const f = useFormatter();
  const cache = useQueryClient();

  const [section, setSection] = useState<'systemLogs' | 'anomalies'>('systemLogs');
  const [filters, setFilters] = useState<MonitoringFilters>(INITIAL_MONITORING_FILTERS);
  const [debouncedText, setDebouncedText] = useState({
    keyword: '',
    service: '',
    statusCode: '',
  });
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedText({
        keyword: filters.keyword,
        service: filters.service,
        statusCode: filters.statusCode,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters.keyword, filters.service, filters.statusCode]);

  const effectiveFilters = useMemo<MonitoringFilters>(
    () => ({
      ...filters,
      keyword: debouncedText.keyword,
      service: debouncedText.service,
      statusCode: debouncedText.statusCode,
    }),
    [filters, debouncedText],
  );

  const dateValid = monitoringDateRangeSchema.safeParse({
    from: filters.from,
    to: filters.to,
  }).success;
  const statusCodeValid =
    section !== 'systemLogs' ||
    monitoringStatusCodeInputSchema.safeParse(filters.statusCode).success;
  const filtersValid = dateValid && statusCodeValid;

  const systemLogQuery = useMemo(
    () => buildSystemLogQuery(effectiveFilters, section === 'systemLogs' ? page : 1, PAGE_SIZE),
    [effectiveFilters, section, page],
  );
  const anomalyQuery = useMemo(
    () => buildAnomalyQuery(effectiveFilters, section === 'anomalies' ? page : 1, PAGE_SIZE),
    [effectiveFilters, section, page],
  );
  const anomalySummaryQuery = useMemo(
    () => buildAnomalySummaryQuery(effectiveFilters),
    [effectiveFilters],
  );

  const checkingHealth = useIsFetching({ queryKey: adminKeys.monitoringHealth }) > 0;
  const logs = useQuery({
    queryKey: adminKeys.systemLogs(systemLogQuery),
    queryFn: ({ signal }) => getSystemLogs(systemLogQuery, signal),
    enabled: dateValid && monitoringStatusCodeInputSchema.safeParse(effectiveFilters.statusCode).success,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const anomalies = useQuery({
    queryKey: adminKeys.anomalies(anomalyQuery),
    queryFn: ({ signal }) => getAnomalies(anomalyQuery, signal),
    enabled: dateValid,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const anomaliesSummary = useQuery({
    queryKey: adminKeys.anomaliesSummary(anomalySummaryQuery),
    queryFn: ({ signal }) => getAnomaliesSummary(anomalySummaryQuery, signal),
    enabled: dateValid,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const activeQuery = section === 'systemLogs' ? logs : anomalies;
  const logRows = logs.data?.items ?? [];
  const anomalyRows = anomalies.data?.items ?? [];
  const totalItems = activeQuery.data?.meta.totalItems ?? 0;
  const totalPages = Math.max(1, activeQuery.data?.meta.totalPages ?? 1);
  const currentPage = Math.min(page, totalPages);

  const selectedLog =
    section === 'systemLogs' ? logRows.find((row) => row.id === selectedId) : undefined;
  const selectedAnomaly =
    section === 'anomalies' ? anomalyRows.find((row) => row.id === selectedId) : undefined;

  const logsReady = logs.data !== undefined && !logs.error;
  const anomaliesReady = anomalies.data !== undefined && !anomalies.error;
  const severitySummary =
    anomaliesSummary.data && !anomaliesSummary.error
      ? anomaliesSummary.data.bySeverity
      : anomaliesReady
        ? anomalies.data.summary.bySeverity
        : undefined;

  const summaryCards: Array<{ key: string; value: number; tone?: 'danger' | 'warn' }> = [];
  if (section === 'systemLogs') {
    if (logsReady) {
      summaryCards.push(
        { key: 'errorCount', value: logs.data.summary.byLevel.ERROR, tone: 'danger' },
        { key: 'warnCount', value: logs.data.summary.byLevel.WARN, tone: 'warn' },
        { key: 'infoCount', value: logs.data.summary.byLevel.INFO },
      );
    }
    if (severitySummary) {
      summaryCards.push({ key: 'highCount', value: severitySummary.HIGH, tone: 'danger' });
    }
  } else {
    if (severitySummary) {
      summaryCards.push(
        { key: 'highCount', value: severitySummary.HIGH, tone: 'danger' },
        { key: 'mediumCount', value: severitySummary.MEDIUM, tone: 'warn' },
        { key: 'lowCount', value: severitySummary.LOW },
      );
    }
    if (logsReady) {
      summaryCards.push({
        key: 'errorCount',
        value: logs.data.summary.byLevel.ERROR,
        tone: 'danger',
      });
    }
  }

  const anomalyTypeEntries = useMemo(() => {
    if (!anomaliesSummary.data || anomaliesSummary.error) return [];
    const byType = anomaliesSummary.data.byType;
    return anomalyTypes
      .map((type) => ({ type, count: byType[type] ?? 0 }))
      .filter((entry) => entry.count > 0);
  }, [anomaliesSummary.data, anomaliesSummary.error]);

  function clearFilters() {
    setFilters(INITIAL_MONITORING_FILTERS);
    setDebouncedText({ keyword: '', service: '', statusCode: '' });
    setPage(1);
    setSelectedId(null);
  }

  function changeFilter(key: keyof MonitoringFilters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
    setSelectedId(null);
  }

  function refreshAll() {
    void logs.refetch();
    void anomalies.refetch();
    void anomaliesSummary.refetch();
    void cache.refetchQueries({ queryKey: adminKeys.monitoringHealth });
  }

  const isUnavailable =
    activeQuery.error instanceof ApiError && activeQuery.error.status === 503;

  return (
    <div className="admin-users-page admin-monitoring-page">
      <div className="admin-users-heading">
        <div>
          <h1>{t('title')}</h1>
          <p>{t('subtitle')}</p>
        </div>
        <Button
          variant="outline"
          disabled={
            checkingHealth ||
            logs.isFetching ||
            anomalies.isFetching ||
            anomaliesSummary.isFetching
          }
          onClick={refreshAll}
        >
          <RefreshCw size={16} aria-hidden="true" />
          {t('refresh')}
        </Button>
      </div>

      <GatewayHealthPanel />

      <section
        className="admin-monitoring-panel admin-monitoring-records"
        aria-labelledby="monitoring-records-title"
      >
        <header className="admin-monitoring-section-heading">
          <div>
            <h2 id="monitoring-records-title">{t('recordsTitle')}</h2>
            <p>{t('recordsDescription')}</p>
          </div>
        </header>

        {summaryCards.length > 0 && (
          <div>
            <div className="admin-monitoring-summary">
              {summaryCards.map((card) => (
                <div key={card.key} data-tone={card.tone}>
                  <span>{t(card.key)}</span>
                  <strong>{f.number(card.value)}</strong>
                </div>
              ))}
            </div>
            <p className="admin-monitoring-note">{t('summaryHint')}</p>
          </div>
        )}

        <div
          className="admin-section-tabs admin-monitoring-tabs"
          role="group"
          aria-label={t('recordsTitle')}
        >
          {(['systemLogs', 'anomalies'] as const).map((key) => {
            const source = key === 'systemLogs' ? logs : anomalies;
            return (
              <Button
                key={key}
                variant="ghost"
                className={section === key ? 'selected' : ''}
                aria-pressed={section === key}
                onClick={() => {
                  setSection(key);
                  clearFilters();
                }}
              >
                {t(key)}
                <span
                  aria-hidden="true"
                  className="admin-monitoring-source-status"
                  data-ready={source.isSuccess && !source.isError}
                >
                  {t(
                    source.isPending
                      ? 'sourcePending'
                      : source.isError
                        ? 'sourceUnavailable'
                        : 'sourceReady',
                  )}
                </span>
              </Button>
            );
          })}
        </div>

        {section === 'anomalies' && anomalyTypeEntries.length > 0 && !isUnavailable && (
          <div className="admin-monitoring-type-breakdown" aria-label={t('anomalyByTypeTitle')}>
            <span className="admin-monitoring-type-label">{t('anomalyByTypeTitle')}</span>
            <div className="admin-monitoring-type-chips">
              {anomalyTypeEntries.map(({ type, count }) => {
                const selected = filters.type === type;
                return (
                  <button
                    key={type}
                    type="button"
                    className={`admin-monitoring-type-chip${selected ? ' selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => changeFilter('type', selected ? '' : type)}
                  >
                    <span>{t(type)}</span>
                    <strong>{f.number(count)}</strong>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeQuery.data !== undefined && !activeQuery.error && (
          <div className="admin-user-filters admin-monitoring-filters">
            <label className="admin-user-search">
              {t('search')}
              <Input
                type="search"
                value={filters.keyword}
                placeholder={t(section === 'systemLogs' ? 'searchLogs' : 'searchAnomalies')}
                onChange={(event) => changeFilter('keyword', event.target.value)}
              />
            </label>

            {section === 'systemLogs' ? (
              <>
                <label>
                  {t('level')}
                  <select
                    aria-label={t('level')}
                    value={filters.level}
                    onChange={(event) => changeFilter('level', event.target.value)}
                  >
                    <option value="">{t('all')}</option>
                    {logLevels.map((value) => (
                      <option key={value} value={value}>
                        {t(value)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {t('category')}
                  <select
                    aria-label={t('category')}
                    value={filters.category}
                    onChange={(event) => changeFilter('category', event.target.value)}
                  >
                    <option value="">{t('all')}</option>
                    {logCategories.map((value) => (
                      <option key={value} value={value}>
                        {t(value)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {t('service')}
                  <Input
                    list="admin-monitoring-services"
                    value={filters.service}
                    placeholder={t('servicePlaceholder')}
                    onChange={(event) => changeFilter('service', event.target.value)}
                  />
                </label>

                <label>
                  {t('statusCode')}
                  <Input
                    inputMode="numeric"
                    maxLength={3}
                    value={filters.statusCode}
                    placeholder={t('statusCodePlaceholder')}
                    aria-invalid={!statusCodeValid}
                    onChange={(event) => changeFilter('statusCode', event.target.value)}
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  {t('severity')}
                  <select
                    aria-label={t('severity')}
                    value={filters.severity}
                    onChange={(event) => changeFilter('severity', event.target.value)}
                  >
                    <option value="">{t('all')}</option>
                    {anomalySeverities.map((value) => (
                      <option key={value} value={value}>
                        {t(value)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {t('type')}
                  <select
                    aria-label={t('type')}
                    value={filters.type}
                    onChange={(event) => changeFilter('type', event.target.value)}
                  >
                    <option value="">{t('all')}</option>
                    {anomalyTypes.map((value) => (
                      <option key={value} value={value}>
                        {t(value)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {t('service')}
                  <Input
                    list="admin-monitoring-services"
                    value={filters.service}
                    placeholder={t('servicePlaceholder')}
                    onChange={(event) => changeFilter('service', event.target.value)}
                  />
                </label>
              </>
            )}

            <label>
              {t('from')}
              <Input
                type="date"
                value={filters.from}
                onChange={(event) => changeFilter('from', event.target.value)}
              />
            </label>

            <label>
              {t('to')}
              <Input
                type="date"
                value={filters.to}
                aria-invalid={!dateValid}
                onChange={(event) => changeFilter('to', event.target.value)}
              />
            </label>

            <Button variant="ghost" onClick={clearFilters}>
              {t('clear')}
            </Button>

            <datalist id="admin-monitoring-services">
              {KNOWN_SERVICES.map((service) => (
                <option key={service} value={service} />
              ))}
            </datalist>
          </div>
        )}

        {!dateValid && (
          <p className="admin-error" role="alert">
            {t('dateOrder')}
          </p>
        )}
        {!statusCodeValid && (
          <p className="admin-error" role="alert">
            {t('invalidStatusCode')}
          </p>
        )}

        {isUnavailable ? (
          <div className="admin-monitoring-unavailable" role="status">
            <span className="admin-monitoring-unavailable-icon">
              <Unplug size={26} aria-hidden="true" />
            </span>
            <h3>{t('unavailableTitle')}</h3>
            <p>{t(section === 'systemLogs' ? 'unavailableLogs' : 'unavailableAnomalies')}</p>
            <p>{t('independentHealth')}</p>
            <Button
              variant="outline"
              disabled={activeQuery.isFetching}
              onClick={() => {
                void activeQuery.refetch();
                if (section === 'anomalies') void anomaliesSummary.refetch();
              }}
            >
              <RefreshCw size={16} aria-hidden="true" />
              {t('retrySource')}
            </Button>
          </div>
        ) : (
          <ContentState
            pending={activeQuery.isPending}
            error={activeQuery.error}
            retry={activeQuery.refetch}
          />
        )}

        {selectedLog && (
          <SystemLogDetailDialog log={selectedLog} onClose={() => setSelectedId(null)} />
        )}
        {selectedAnomaly && (
          <AnomalyDetailDialog anomaly={selectedAnomaly} onClose={() => setSelectedId(null)} />
        )}

        {!activeQuery.isPending && !activeQuery.error && filtersValid && (
          <>
            {section === 'systemLogs' ? (
              logRows.length > 0 ? (
                <div className="admin-table-scroll">
                  <table className="admin-users-table admin-monitoring-table">
                    <thead>
                      <tr>
                        {[
                          'time',
                          'level',
                          'service',
                          'category',
                          'endpoint',
                          'statusCode',
                          'duration',
                          'actions',
                        ].map((col) => (
                          <th key={col} scope="col">
                            {t(col)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {logRows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            {f.dateTime(new Date(row.timestamp), {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td>
                            <MonitoringBadge value={row.level} />
                          </td>
                          <td>{row.service}</td>
                          <td>{t(row.category)}</td>
                          <td className="admin-monitoring-endpoint">
                            <code>{row.method}</code> <span>{row.path}</span>
                          </td>
                          <td>
                            <StatusCodeBadge statusCode={row.statusCode} />
                          </td>
                          <td>{t('durationValue', { ms: f.number(row.durationMs) })}</td>
                          <td>
                            <Button
                              variant="ghost"
                              aria-haspopup="dialog"
                              onClick={() => setSelectedId(row.id)}
                            >
                              {t('view')}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-state">{t('empty')}</div>
              )
            ) : anomalyRows.length > 0 ? (
              <div className="admin-table-scroll">
                <table className="admin-users-table admin-monitoring-table">
                  <thead>
                    <tr>
                      {[
                        'time',
                        'type',
                        'severity',
                        'service',
                        'sourceIp',
                        'occurrences',
                        'actions',
                      ].map((col) => (
                        <th key={col} scope="col">
                          {t(col)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {anomalyRows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          {f.dateTime(new Date(row.detectedAt), {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td>{t(row.type)}</td>
                        <td>
                          <MonitoringBadge value={row.severity} />
                        </td>
                        <td>{row.service}</td>
                        <td>
                          <code>{row.sourceIp}</code>
                        </td>
                        <td>
                          {t('occurrenceValue', {
                            count: f.number(row.occurrenceCount),
                            seconds: f.number(row.windowSeconds),
                          })}
                        </td>
                        <td>
                          <Button
                            variant="ghost"
                            aria-haspopup="dialog"
                            onClick={() => setSelectedId(row.id)}
                          >
                            {t('view')}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-state">{t('empty')}</div>
            )}

            <div className="admin-user-pagination">
              <span>{t('count', { count: totalItems })}</span>
              <Button
                variant="outline"
                disabled={currentPage <= 1 || activeQuery.isFetching}
                onClick={() => {
                  setPage(currentPage - 1);
                  setSelectedId(null);
                }}
              >
                {t('previous')}
              </Button>
              <span>{t('page', { page: currentPage, pages: totalPages })}</span>
              <Button
                variant="outline"
                disabled={currentPage >= totalPages || activeQuery.isFetching}
                onClick={() => {
                  setPage(currentPage + 1);
                  setSelectedId(null);
                }}
              >
                {t('next')}
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function MonitoringBadge({ value }: { value: string }) {
  const t = useTranslations('AdminMonitoring');
  const isDanger = value === 'ERROR' || value === 'HIGH';
  const isWarning = value === 'WARN' || value === 'MEDIUM';
  return (
    <span
      className={`admin-badge${isDanger ? ' failed' : isWarning ? ' warning' : ''}`}
    >
      {t(value)}
    </span>
  );
}

function StatusCodeBadge({ statusCode }: { statusCode: number }) {
  const isDanger = statusCode >= 500;
  const isWarning = statusCode >= 400 && statusCode < 500;
  return (
    <span
      className={`admin-badge${isDanger ? ' failed' : isWarning ? ' warning' : ''}`}
    >
      {statusCode}
    </span>
  );
}

function SystemLogDetailDialog({
  log,
  onClose,
}: {
  log: SystemLog;
  onClose: () => void;
}) {
  const t = useTranslations('AdminMonitoring');
  const f = useFormatter();

  const fields = [
    ['id', log.id],
    ['time', f.dateTime(new Date(log.timestamp), { dateStyle: 'medium', timeStyle: 'medium' })],
    ['level', t(log.level)],
    ['category', t(log.category)],
    ['service', log.service],
    ['method', log.method],
    ['path', log.path],
    ['statusCode', String(log.statusCode)],
    ['duration', t('durationValue', { ms: f.number(log.durationMs) })],
    ['ipAddress', log.ipAddress],
    ['actorId', log.actorId || t('absent')],
    ['actorRole', log.actorRole || t('absent')],
    ['correlationId', log.correlationId || t('absent')],
  ] as const;

  return (
    <AdminDetailDialog
      title={t('detailLog')}
      closeLabel={t('close')}
      onClose={onClose}
      bodyClassName="admin-activity-detail"
    >
      <dl className="admin-user-fields">
        {fields.map(([key, value]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="admin-content-text">{log.message}</p>
      {isUuidActor(log.actorId) && (
        <Link className="admin-text-link" href={`/admin/users/${log.actorId}`}>
          {t('userLink')}
        </Link>
      )}
    </AdminDetailDialog>
  );
}

function AnomalyDetailDialog({
  anomaly,
  onClose,
}: {
  anomaly: AnomalyAlert;
  onClose: () => void;
}) {
  const t = useTranslations('AdminMonitoring');
  const f = useFormatter();

  const fields = [
    ['id', anomaly.id],
    [
      'time',
      f.dateTime(new Date(anomaly.detectedAt), { dateStyle: 'medium', timeStyle: 'medium' }),
    ],
    ['type', t(anomaly.type)],
    ['severity', t(anomaly.severity)],
    ['service', anomaly.service],
    ['sourceIp', anomaly.sourceIp],
    ['path', anomaly.path],
    [
      'occurrences',
      t('occurrenceValue', {
        count: f.number(anomaly.occurrenceCount),
        seconds: f.number(anomaly.windowSeconds),
      }),
    ],
    ['actorId', anomaly.actorId || t('absent')],
    ['correlationId', anomaly.correlationId || t('absent')],
  ] as const;

  return (
    <AdminDetailDialog
      title={t('detailAnomaly')}
      closeLabel={t('close')}
      onClose={onClose}
      bodyClassName="admin-activity-detail"
    >
      <dl className="admin-user-fields">
        {fields.map(([key, value]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="admin-content-text">{anomaly.summary}</p>
      <p className="admin-content-muted">{t('caution')}</p>
      <p className="admin-content-muted">{t('readonlyNote')}</p>
      {isUuidActor(anomaly.actorId) && (
        <Link className="admin-text-link" href={`/admin/users/${anomaly.actorId}`}>
          {t('userLink')}
        </Link>
      )}
    </AdminDetailDialog>
  );
}
