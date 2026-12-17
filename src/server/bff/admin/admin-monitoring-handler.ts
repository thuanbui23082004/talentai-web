import { NextRequest, NextResponse } from 'next/server';
import { mockActiveUsers, mockAnomalies, mockSystemLogs } from '@/mocks/fixtures/admin-monitoring';
import {
  anomalyQuerySchema,
  anomalySummaryQuerySchema,
  systemLogQuerySchema,
} from '@/features/admin/schemas/monitoring';

const problem = (status: number, code: string) =>
  NextResponse.json({ error: { code, message: code } }, { status });

const ok = (body: unknown) =>
  NextResponse.json(body, { headers: { 'Cache-Control': 'private, no-store' } });

function hasDuplicateParams(searchParams: URLSearchParams) {
  return [...searchParams.keys()].some((key) => searchParams.getAll(key).length > 1);
}

// Called after the shared admin authorization guard.
export async function handleAdminMonitoring(request: NextRequest, path: string) {
  if (path === 'admin/active-users') {
    if (request.method !== 'GET') return problem(405, 'METHOD_NOT_ALLOWED');
    if (request.nextUrl.search) return problem(422, 'VALIDATION_FAILED');
    if (request.headers.get('x-mock-scenario') === 'empty') {
      return ok({
        enabled: false,
        timestamp: mockActiveUsers.timestamp,
        inFlightRequests: 0,
        windows: {
          '1m': { authenticated: 0, guests: 0, total: 0 },
          '5m': { authenticated: 0, guests: 0, total: 0 },
          '15m': { authenticated: 0, guests: 0, total: 0 },
        },
      });
    }
    return ok(mockActiveUsers);
  }
  const match = /^admin\/(system-logs|anomalies(?:\/summary)?)$/.exec(path);
  if (!match) return;
  if (request.method !== 'GET') return problem(405, 'METHOD_NOT_ALLOWED');
  if (hasDuplicateParams(request.nextUrl.searchParams)) {
    return problem(422, 'VALIDATION_FAILED');
  }

  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const empty = request.headers.get('x-mock-scenario') === 'empty';
  const target = match[1];

  if (target === 'system-logs') {
    const parsed = systemLogQuerySchema.safeParse(raw);
    if (!parsed.success) return problem(422, 'VALIDATION_FAILED');
    const q = parsed.data;
    const keyword = q.keyword?.toLocaleLowerCase('vi');
    const service = q.service?.toLocaleLowerCase('vi');
    const filtered = empty
      ? []
      : mockSystemLogs
          .filter(
            (row) =>
              (!q.level || row.level === q.level) &&
              (!service || row.service.toLocaleLowerCase('vi') === service) &&
              (!q.category || row.category === q.category) &&
              (q.statusCode === undefined || row.statusCode === q.statusCode) &&
              (!q.from || Date.parse(row.timestamp) >= Date.parse(q.from)) &&
              (!q.to || Date.parse(row.timestamp) <= Date.parse(q.to)) &&
              (!keyword ||
                [
                  row.message,
                  row.path,
                  row.service,
                  row.method,
                  row.correlationId,
                  row.actorId,
                  row.ipAddress,
                ].some((value) => value?.toLocaleLowerCase('vi').includes(keyword))),
          )
          .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    const byLevel = { ERROR: 0, WARN: 0, INFO: 0 };
    for (const row of filtered) byLevel[row.level] += 1;

    return ok({
      items: filtered.slice((q.page - 1) * q.pageSize, q.page * q.pageSize),
      meta: {
        page: q.page,
        pageSize: q.pageSize,
        totalItems: filtered.length,
        totalPages: Math.ceil(filtered.length / q.pageSize),
      },
      summary: { total: filtered.length, byLevel },
    });
  }

  if (target === 'anomalies/summary') {
    const parsed = anomalySummaryQuerySchema.safeParse(raw);
    if (!parsed.success) return problem(422, 'VALIDATION_FAILED');
    const q = parsed.data;
    const service = q.service?.toLocaleLowerCase('vi');
    const filtered = empty
      ? []
      : mockAnomalies.filter(
          (row) =>
            (!service || row.service.toLocaleLowerCase('vi') === service) &&
            (!q.from || Date.parse(row.detectedAt) >= Date.parse(q.from)) &&
            (!q.to || Date.parse(row.detectedAt) <= Date.parse(q.to)),
        );

    const bySeverity = { HIGH: 0, MEDIUM: 0, LOW: 0 };
    const byType: Record<string, number> = {};
    for (const row of filtered) {
      bySeverity[row.severity] += 1;
      byType[row.type] = (byType[row.type] ?? 0) + 1;
    }

    return ok({
      total: filtered.length,
      bySeverity,
      byType,
    });
  }

  const parsed = anomalyQuerySchema.safeParse(raw);
  if (!parsed.success) return problem(422, 'VALIDATION_FAILED');
  const q = parsed.data;
  const keyword = q.keyword?.toLocaleLowerCase('vi');
  const service = q.service?.toLocaleLowerCase('vi');
  const filtered = empty
    ? []
    : mockAnomalies
        .filter(
          (row) =>
            (!q.severity || row.severity === q.severity) &&
            (!q.type || row.type === q.type) &&
            (!service || row.service.toLocaleLowerCase('vi') === service) &&
            (!q.from || Date.parse(row.detectedAt) >= Date.parse(q.from)) &&
            (!q.to || Date.parse(row.detectedAt) <= Date.parse(q.to)) &&
            (!keyword ||
              [
                row.summary,
                row.path,
                row.service,
                row.sourceIp,
                row.actorId,
                row.correlationId,
                row.id,
              ].some((value) => value?.toLocaleLowerCase('vi').includes(keyword))),
        )
        .sort((a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt));

  const bySeverity = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const row of filtered) bySeverity[row.severity] += 1;

  return ok({
    items: filtered.slice((q.page - 1) * q.pageSize, q.page * q.pageSize),
    meta: {
      page: q.page,
      pageSize: q.pageSize,
      totalItems: filtered.length,
      totalPages: Math.ceil(filtered.length / q.pageSize),
    },
    summary: { total: filtered.length, bySeverity },
  });
}
