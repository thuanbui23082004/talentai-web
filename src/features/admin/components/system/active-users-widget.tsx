'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Activity,
  AlertTriangle,
  Globe,
  Info,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { adminKeys } from '@/features/admin/query-keys';
import {
  activeWindowKeys,
  type ActiveWindowKey,
} from '@/features/admin/schemas/active-users';
import {
  ActiveUsersError,
  getActiveUsers,
} from '@/features/admin/services/active-users';
import './active-users-widget.css';

const POLL_INTERVAL_MS = 20_000;
const DISABLED_POLL_INTERVAL_MS = 30_000;
const MANUAL_REFRESH_COOLDOWN_MS = 3_000;

export function ActiveUsersWidget() {
  const t = useTranslations('AdminActiveUsers');
  const a = useTranslations('Admin');
  const f = useFormatter();

  const [windowKey, setWindowKey] = useState<ActiveWindowKey>('5m');
  const [showTooltip, setShowTooltip] = useState(false);
  const [refreshCooldown, setRefreshCooldown] = useState(false);
  const cooldownTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownTimer.current !== null) {
        window.clearTimeout(cooldownTimer.current);
      }
    };
  }, []);

  const query = useQuery({
    queryKey: adminKeys.activeUsers,
    queryFn: ({ signal }) => getActiveUsers(signal),
    retry: false,
    staleTime: 15_000,
    refetchIntervalInBackground: false,
    refetchInterval: (state) => {
      const error = state.state.error;
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        return false;
      }
      if (
        error instanceof ActiveUsersError &&
        error.status === 429 &&
        error.retryAfterSeconds
      ) {
        const remaining =
          state.state.errorUpdatedAt + error.retryAfterSeconds * 1000 - Date.now();
        return remaining > 0 ? remaining : POLL_INTERVAL_MS;
      }
      return state.state.data?.enabled === false
        ? DISABLED_POLL_INTERVAL_MS
        : POLL_INTERVAL_MS;
    },
  });

  const data = query.data;
  const error = query.error;
  const isAuthError = error instanceof ApiError && [401, 403].includes(error.status);
  const isRateLimited = error instanceof ApiError && error.status === 429;
  const retryAfterSeconds =
    error instanceof ActiveUsersError && error.retryAfterSeconds
      ? error.retryAfterSeconds
      : 30;
  const isDegraded = Boolean(error) && !isAuthError && !isRateLimited;
  const currentWindow = data?.windows[windowKey];
  const isLive = Boolean(data?.enabled && !error);

  function handleManualRefresh() {
    if (query.isFetching || refreshCooldown) return;
    setRefreshCooldown(true);
    if (cooldownTimer.current !== null) {
      window.clearTimeout(cooldownTimer.current);
    }
    cooldownTimer.current = window.setTimeout(() => {
      setRefreshCooldown(false);
      cooldownTimer.current = null;
    }, MANUAL_REFRESH_COOLDOWN_MS);
    void query.refetch();
  }

  return (
    <section
      className="admin-panel admin-ccu-widget"
      aria-labelledby="admin-ccu-title"
    >
      <header className="admin-ccu-header">
        <div className="admin-ccu-heading">
          <div className="admin-ccu-title-row">
            <h2 id="admin-ccu-title">{t('title')}</h2>
            <div className="admin-ccu-tooltip-wrap">
              <button
                type="button"
                className="admin-ccu-info-btn"
                aria-label={t('tooltipLabel')}
                aria-expanded={showTooltip}
                aria-controls="admin-ccu-tooltip-panel"
                title={t('tooltipText')}
                onClick={() => setShowTooltip((prev) => !prev)}
              >
                <Info size={16} aria-hidden="true" />
              </button>
              {showTooltip && (
                <p
                  id="admin-ccu-tooltip-panel"
                  role="note"
                  className="admin-ccu-tooltip-popover"
                >
                  {t('tooltipText')}
                </p>
              )}
            </div>
            {data && !data.enabled && (
              <span className="admin-ccu-badge disabled" role="status">
                {t('disabledBadge')}
              </span>
            )}
            {isLive && (
              <span className="admin-ccu-badge live">
                <span className="admin-ccu-dot" aria-hidden="true" />
                {t('liveBadge')}
              </span>
            )}
          </div>
          {data && (
            <p className="admin-ccu-updated">
              {t('updatedAt', {
                time: f.dateTime(new Date(data.timestamp), {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                }),
              })}
            </p>
          )}
        </div>

        <div className="admin-ccu-controls">
          <div
            className="admin-ccu-windows"
            role="group"
            aria-label={t('windowGroupLabel')}
          >
            {activeWindowKeys.map((key) => (
              <button
                key={key}
                type="button"
                className={`admin-ccu-window-btn${windowKey === key ? ' active' : ''}`}
                aria-pressed={windowKey === key}
                onClick={() => setWindowKey(key)}
              >
                {t(`windows.${key}`)}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            className="admin-ccu-refresh-btn"
            aria-label={t('refreshAria')}
            disabled={query.isFetching || refreshCooldown}
            onClick={handleManualRefresh}
          >
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={query.isFetching ? 'admin-ccu-spin' : undefined}
            />
            {t('refresh')}
          </Button>
        </div>
      </header>

      {isRateLimited && (
        <div className="admin-ccu-notice warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{t('rateLimitedNotice', { seconds: retryAfterSeconds })}</span>
        </div>
      )}

      {isDegraded && data && (
        <div className="admin-ccu-notice warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{t('degradedNotice')}</span>
        </div>
      )}

      {query.isPending && !data ? (
        <div
          className="admin-ccu-skeleton"
          aria-busy="true"
          aria-label={t('loading')}
        >
          <span />
          <span />
          <span />
          <span />
        </div>
      ) : isAuthError ? (
        <div className="admin-state" role="alert">
          <p>{a('sessionExpired')}</p>
          <Link href="/admin/login">{a('backLogin')}</Link>
        </div>
      ) : !data && error ? (
        <div className="admin-ccu-unavailable" role="status">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>{t('unavailableTitle')}</strong>
            <p>{t('unavailableHint')}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetching || refreshCooldown}
            onClick={handleManualRefresh}
          >
            {t('retry')}
          </Button>
        </div>
      ) : data && currentWindow ? (
        <div className="admin-ccu-grid" data-enabled={data.enabled}>
          <article className="admin-ccu-kpi primary">
            <div className="admin-ccu-kpi-head">
              <span className="admin-ccu-kpi-label">
                <span
                  className={`admin-ccu-dot${isLive ? '' : ' muted'}`}
                  aria-hidden="true"
                />
                {t('totalLabel')}
              </span>
              <span className="admin-ccu-kpi-icon">
                <Users size={18} aria-hidden="true" />
              </span>
            </div>
            <strong className="admin-ccu-kpi-value">
              {f.number(currentWindow.total)}
            </strong>
            <p className="admin-ccu-kpi-hint">
              {t('totalHint', { window: t(`windows.${windowKey}`) })}
            </p>
          </article>

          <article className="admin-ccu-kpi">
            <div className="admin-ccu-kpi-head">
              <span className="admin-ccu-kpi-label">{t('authenticatedLabel')}</span>
              <span className="admin-ccu-kpi-icon">
                <UserCheck size={18} aria-hidden="true" />
              </span>
            </div>
            <strong className="admin-ccu-kpi-value">
              {f.number(currentWindow.authenticated)}
            </strong>
            <p className="admin-ccu-kpi-hint">{t('authenticatedHint')}</p>
          </article>

          <article className="admin-ccu-kpi">
            <div className="admin-ccu-kpi-head">
              <span className="admin-ccu-kpi-label">{t('guestsLabel')}</span>
              <span className="admin-ccu-kpi-icon">
                <Globe size={18} aria-hidden="true" />
              </span>
            </div>
            <strong className="admin-ccu-kpi-value">
              {f.number(currentWindow.guests)}
            </strong>
            <p className="admin-ccu-kpi-hint">{t('guestsHint')}</p>
          </article>

          <article className="admin-ccu-kpi">
            <div className="admin-ccu-kpi-head">
              <span className="admin-ccu-kpi-label">{t('inFlightLabel')}</span>
              <span className="admin-ccu-kpi-icon">
                <Activity size={18} aria-hidden="true" />
              </span>
            </div>
            <strong className="admin-ccu-kpi-value">
              {f.number(data.inFlightRequests)}
            </strong>
            <p className="admin-ccu-kpi-hint">{t('inFlightHint')}</p>
          </article>
        </div>
      ) : null}
    </section>
  );
}
