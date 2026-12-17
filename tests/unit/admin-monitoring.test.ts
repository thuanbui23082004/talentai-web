import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { handleMockRequest } from '@/server/bff/mock-adapter';
import { handleBffRequest } from '@/server/bff/handler';
import { handleAdminMonitoringService } from '@/server/bff/admin/monitoring-service';
import { getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';
import { mockAnomalies, mockSystemLogs } from '@/mocks/fixtures/admin-monitoring';
import {
  anomalyAlertSchema,
  anomalyPageSchema,
  anomalySummarySchema,
  systemLogPageSchema,
  systemLogSchema,
} from '@/features/admin/schemas/monitoring';
import {
  buildAnomalyQuery,
  buildAnomalySummaryQuery,
  buildSystemLogQuery,
  INITIAL_MONITORING_FILTERS,
  isUuidActor,
  monitoringDateRangeSchema,
  monitoringStatusCodeInputSchema,
} from '@/features/admin/monitoring-rules';

const ROOT = 'http://gateway.test/api/v1';
const ADMIN_ID = '00000000-0000-4000-8000-000000000901';

function mockCall(
  path: string,
  method = 'GET',
  headers: Record<string, string> = {},
  cookie = 'talentai_mock_admin_session=monitoring-test',
) {
  return handleMockRequest(
    new NextRequest(`http://localhost/api/bff/${path}`, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...headers },
    }),
    path.split('?')[0],
  );
}

function realRequest(path: string, method = 'GET', cookie = 'access_token=monitoring-token') {
  return new Request(`http://localhost/api/bff/admin/${path}`, {
    method,
    headers: cookie ? { cookie } : {},
  });
}

function stubRealGateway(
  role = 'ADMIN',
  handler?: (url: URL, init?: RequestInit) => Response | undefined,
) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/auth/me')) {
      return Response.json({
        success: true,
        data: {
          profile: {
            id: ADMIN_ID,
            email: 'admin@example.test',
            displayName: 'Admin',
            status: 'ACTIVE',
            roles: [role],
          },
        },
      });
    }
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer monitoring-token');
    const custom = handler?.(url, init);
    if (custom) return custom;
    throw new Error(`Unexpected upstream call: ${url.href}`);
  });
}

beforeEach(() => {
  getRecruiterMockStore().sessions.set('monitoring-test', {
    role: 'admin',
    csrf: 'monitoring-csrf',
    userId: ADMIN_ID,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('Admin monitoring schemas and query builders', () => {
  it('validates fixtures and builds server-side queries with VN timezone bounds', () => {
    expect(systemLogSchema.array().parse(mockSystemLogs)).toHaveLength(15);
    expect(anomalyAlertSchema.array().parse(mockAnomalies)).toHaveLength(12);

    const logQuery = buildSystemLogQuery(
      {
        ...INITIAL_MONITORING_FILTERS,
        keyword: '  payments  ',
        service: ' payment-service ',
        level: 'ERROR',
        category: 'PAYMENT',
        statusCode: '502',
        from: '2026-12-01',
        to: '2026-12-16',
      },
      2,
      10,
    );
    expect(logQuery).toEqual({
      level: 'ERROR',
      category: 'PAYMENT',
      service: 'payment-service',
      statusCode: 502,
      keyword: 'payments',
      from: '2026-12-01T00:00:00.000+07:00',
      to: '2026-12-16T23:59:59.999+07:00',
      page: 2,
      pageSize: 10,
    });

    const anomalyQuery = buildAnomalyQuery(
      {
        ...INITIAL_MONITORING_FILTERS,
        severity: 'HIGH',
        type: 'AUTH_BRUTE_FORCE',
        service: 'auth-service',
        keyword: '203.0.113.15',
      },
      1,
      10,
    );
    expect(anomalyQuery).toEqual({
      severity: 'HIGH',
      type: 'AUTH_BRUTE_FORCE',
      service: 'auth-service',
      keyword: '203.0.113.15',
      page: 1,
      pageSize: 10,
    });

    expect(
      buildAnomalySummaryQuery({
        ...INITIAL_MONITORING_FILTERS,
        service: 'auth-service',
        from: '2026-12-01',
      }),
    ).toEqual({
      service: 'auth-service',
      from: '2026-12-01T00:00:00.000+07:00',
    });

    expect(monitoringDateRangeSchema.safeParse({ from: '2026-12-17', to: '2026-12-01' }).success).toBe(false);
    expect(monitoringStatusCodeInputSchema.safeParse('502').success).toBe(true);
    expect(monitoringStatusCodeInputSchema.safeParse('99').success).toBe(false);
    expect(monitoringStatusCodeInputSchema.safeParse('600').success).toBe(false);
    expect(isUuidActor(ADMIN_ID)).toBe(true);
    expect(isUuidActor('not-a-uuid')).toBe(false);
  });
});

describe('Admin monitoring mock BFF endpoints', () => {
  it('filters system logs, returns summary.byLevel and paginates server-side', async () => {
    const res = await mockCall(
      'admin/system-logs?level=ERROR&category=PAYMENT&statusCode=502&keyword=REQ-GW-0001&page=1&pageSize=10',
    );
    expect(res.status).toBe(200);
    const body = systemLogPageSchema.parse(await res.json());
    expect(body.items).toHaveLength(1);
    expect(body.items[0].service).toBe('payment-service');
    expect(body.summary).toEqual({
      total: 1,
      byLevel: { ERROR: 1, WARN: 0, INFO: 0 },
    });

    const empty = await mockCall('admin/system-logs', 'GET', { 'x-mock-scenario': 'empty' });
    expect(systemLogPageSchema.parse(await empty.json())).toMatchObject({
      items: [],
      meta: { totalItems: 0, totalPages: 0 },
      summary: { total: 0, byLevel: { ERROR: 0, WARN: 0, INFO: 0 } },
    });
  });

  it('filters anomalies and computes anomalies/summary bySeverity and byType', async () => {
    const res = await mockCall(
      'admin/anomalies?severity=HIGH&type=AUTH_BRUTE_FORCE&service=auth-service&page=1&pageSize=10',
    );
    expect(res.status).toBe(200);
    const page = anomalyPageSchema.parse(await res.json());
    expect(page.items).toHaveLength(2);
    expect(page.summary).toEqual({
      total: 2,
      bySeverity: { HIGH: 2, MEDIUM: 0, LOW: 0 },
    });

    const summaryRes = await mockCall('admin/anomalies/summary?service=job-posting-service');
    expect(summaryRes.status).toBe(200);
    const summary = anomalySummarySchema.parse(await summaryRes.json());
    expect(summary).toEqual({
      total: 4,
      bySeverity: { HIGH: 0, MEDIUM: 2, LOW: 2 },
      byType: { RATE_LIMIT_ABUSE: 2, SUSPICIOUS_4XX_BURST: 2 },
    });
  });

  it('rejects invalid query parameters, duplicate keys, write methods and unauthorized sessions', async () => {
    expect((await mockCall('admin/system-logs?from=bad')).status).toBe(422);
    expect((await mockCall('admin/system-logs?statusCode=999')).status).toBe(422);
    expect((await mockCall('admin/system-logs?level=ERROR&level=WARN')).status).toBe(422);
    expect((await mockCall('admin/anomalies?severity=CRITICAL')).status).toBe(422);
    expect((await mockCall('admin/anomalies?page=0')).status).toBe(422);
    expect((await mockCall('admin/anomalies/summary?from=2026-12-17T00:00:00Z&to=2026-12-01T00:00:00Z')).status).toBe(422);
    expect((await mockCall('admin/system-logs', 'POST')).status).toBe(405);
    expect((await mockCall('admin/system-logs', 'GET', {}, '')).status).toBe(401);

    getRecruiterMockStore().sessions.set('monitoring-recruiter', { role: 'recruiter', csrf: 'x' });
    expect(
      (await mockCall('admin/anomalies', 'GET', {}, 'talentai_mock_admin_session=monitoring-recruiter'))
        .status,
    ).toBe(403);
  });
});

describe('Admin monitoring real BFF adapter', () => {
  beforeEach(() => {
    vi.stubEnv('DATA_MODE', 'mock');
    vi.stubEnv('ADMIN_DATA_MODE', 'real');
  });

  it('translates 1-based paging and query params to Gateway 0-based API and unwraps { success: true, data }', async () => {
    const fetchSpy = stubRealGateway('ADMIN', (url) => {
      if (url.pathname.endsWith('/admin/system-logs')) {
        expect(url.searchParams.get('page')).toBe('1');
        expect(url.searchParams.get('size')).toBe('10');
        expect(url.searchParams.get('level')).toBe('ERROR');
        expect(url.searchParams.get('service')).toBe('payment-service');
        expect(url.searchParams.get('category')).toBe('PAYMENT');
        expect(url.searchParams.get('statusCode')).toBe('502');
        expect(url.searchParams.get('keyword')).toBe('orders');
        return Response.json({
          success: true,
          data: {
            content: [
              {
                ...mockSystemLogs[0],
                durationMs: 12.6,
                actorId: null,
                actorRole: null,
                correlationId: null,
              },
            ],
            totalElements: 11,
            totalPages: 2,
            size: 10,
            number: 1,
            summary: { total: 11, byLevel: { ERROR: 4, WARN: 3, INFO: 4 } },
          },
        });
      }
      if (url.pathname.endsWith('/admin/anomalies')) {
        expect(url.searchParams.get('page')).toBe('0');
        expect(url.searchParams.get('size')).toBe('10');
        expect(url.searchParams.get('severity')).toBe('HIGH');
        expect(url.searchParams.get('type')).toBe('WEBHOOK_ANOMALY');
        return Response.json({
          success: true,
          data: {
            content: [{ ...mockAnomalies[3], actorId: null, correlationId: null }],
            totalElements: 1,
            totalPages: 1,
            size: 10,
            number: 0,
            summary: { total: 1, bySeverity: { HIGH: 1, MEDIUM: 0, LOW: 0 } },
          },
        });
      }
      if (url.pathname.endsWith('/admin/anomalies/summary')) {
        expect(url.searchParams.get('service')).toBe('auth-service');
        return Response.json({
          success: true,
          data: {
            total: 3,
            bySeverity: { HIGH: 2, MEDIUM: 1, LOW: 0 },
            byType: { AUTH_BRUTE_FORCE: 2, RATE_LIMIT_ABUSE: 1 },
          },
        });
      }
      return undefined;
    });

    const logsRes = await handleAdminMonitoringService(
      realRequest(
        'system-logs?page=2&pageSize=10&level=ERROR&service=payment-service&category=PAYMENT&statusCode=502&keyword=orders',
      ),
      ROOT,
    );
    expect(logsRes.status).toBe(200);
    const logsData = systemLogPageSchema.parse(await logsRes.json());
    expect(logsData.meta).toEqual({ page: 2, pageSize: 10, totalItems: 11, totalPages: 2 });
    expect(logsData.items[0].durationMs).toBe(13);
    expect(logsData.items[0].actorId).toBeUndefined();
    expect(logsData.summary.byLevel.ERROR).toBe(4);

    const anomaliesRes = await handleAdminMonitoringService(
      realRequest('anomalies?page=1&pageSize=10&severity=HIGH&type=WEBHOOK_ANOMALY'),
      ROOT,
    );
    expect(anomaliesRes.status).toBe(200);
    const anomaliesData = anomalyPageSchema.parse(await anomaliesRes.json());
    expect(anomaliesData.items[0].type).toBe('WEBHOOK_ANOMALY');
    expect(anomaliesData.summary.bySeverity.HIGH).toBe(1);

    const summaryRes = await handleAdminMonitoringService(
      realRequest('anomalies/summary?service=auth-service'),
      ROOT,
    );
    expect(summaryRes.status).toBe(200);
    expect(anomalySummarySchema.parse(await summaryRes.json())).toEqual({
      total: 3,
      bySeverity: { HIGH: 2, MEDIUM: 1, LOW: 0 },
      byType: { AUTH_BRUTE_FORCE: 2, RATE_LIMIT_ABUSE: 1 },
    });

    expect(fetchSpy).toHaveBeenCalled();
  });

  it('maps upstream 400 -> 422, 404/503 -> 503 and enforces admin RBAC via BFF dispatch', async () => {
    stubRealGateway('ADMIN', (url) => {
      if (url.pathname.endsWith('/admin/system-logs')) {
        return Response.json({ error: { code: 'VALIDATION_FAILED', message: 'raw secret' } }, { status: 400 });
      }
      if (url.pathname.endsWith('/admin/anomalies')) {
        return new Response('es down detail', { status: 503 });
      }
      if (url.pathname.endsWith('/admin/anomalies/summary')) {
        return new Response('not found', { status: 404 });
      }
      return undefined;
    });

    const badReq = await handleBffRequest(realRequest('system-logs'));
    expect(badReq.status).toBe(422);
    expect(await badReq.text()).not.toContain('raw secret');

    const unavailable = await handleBffRequest(realRequest('anomalies'));
    expect(unavailable.status).toBe(503);
    expect(await unavailable.text()).not.toContain('es down detail');

    const legacy404 = await handleBffRequest(realRequest('anomalies/summary'));
    expect(legacy404.status).toBe(503);

    vi.restoreAllMocks();
    stubRealGateway('CANDIDATE');
    expect((await handleBffRequest(realRequest('system-logs'))).status).toBe(403);
    expect((await handleBffRequest(realRequest('anomalies', 'GET', ''))).status).toBe(401);
  });
});
