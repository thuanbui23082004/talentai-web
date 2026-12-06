import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleBffRequest } from '@/server/bff/handler';
import { handleAdminObservability, parseGatewayMetrics } from '@/server/bff/admin/observability-service';
import { handleAdminStatusBreakdown } from '@/server/bff/admin/status-breakdown-service';
import { handleAdminAdministrativeLocations } from '@/server/bff/admin/administrative-locations-service';
import { handleAdminCatalogService } from '@/server/bff/admin/catalog-service';
import { handleAdminJobCategories } from '@/server/bff/admin/job-categories-service';
import { handleAdminDashboard } from '@/server/bff/admin/dashboard-service';
const root = 'http://gateway.test/api/v1', uid = '10000000-0000-4000-8000-000000000001';
const profile = (role: string) => ({ success: true, data: { profile: { id: uid, email: 'expansion@talentai.test', displayName: 'Test', status: 'ACTIVE', roles: [role] } } });
const request = (path: string, method = 'GET') => new Request('http://localhost/api/bff/admin/' + path, { method, headers: { cookie: 'access_token=expansion-unit-token' } });
const metrics = 'gateway_http_requests_total{method="GET",status="200"} 8\ngateway_http_requests_total{method="GET",status="404"} 1\ngateway_http_requests_total{method="POST",status="503"} 1\ngateway_http_request_duration_ms_sum 250\ngateway_http_request_duration_ms_count 10\ngateway_circuit_breaker_state{target="http://private-internal:3002"} 2';
const finance = { totalRevenue: 500, totalOrders: 5, paidOrders: 1, pendingOrders: 1, cancelledOrders: 1, failedOrders: 0, refundedOrders: 1, refundPendingOrders: 1, revenueByProvider: { VIETQR: 500 } };
function network(role = 'ADMIN', override?: (url: URL) => Response | undefined) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/auth/me')) return Response.json(profile(role));
    const replaced = override?.(url); if (replaced) return replaced;
    if (url.pathname === '/health') return Response.json({ status: 'ok', secret: 'not-forwarded' });
    if (url.pathname === '/health/ready') return Response.json({ status: 'ready', redis: 'up', circuits: { 'private-service-url': { state: 'CLOSED' } } });
    if (url.pathname === '/metrics') return new Response(metrics);
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer expansion-unit-token');
    if (url.pathname.endsWith('/admin/users')) {
      const n = url.searchParams.has('locked') ? 3 : url.searchParams.get('role') === 'CANDIDATE' ? 8 : url.searchParams.get('role') === 'RECRUITER' ? 5 : url.searchParams.get('role') === 'ADMIN' ? 2 : url.searchParams.has('status') ? 4 : 10;
      return Response.json({ success: true, data: { totalElements: n } });
    }
    if (url.pathname.endsWith('/admin/jobs')) return Response.json({ code: 200, data: { totalElements: url.searchParams.get('includeDeleted') === 'true' ? 12 : url.searchParams.has('status') ? 1 : 8 } });
    if (url.pathname.endsWith('/admin/companies')) return Response.json({ data: { totalElements: 6 } });
    if (url.pathname.endsWith('/admin/industries')) return Response.json({ data: [{ id: 7, name: 'Công nghệ', companyCount: 5 }, { id: 8, name: 'Khác' }] });
    if (url.pathname.endsWith('/admin/orders/statistics')) return Response.json(finance);
    if (url.pathname.endsWith('/job-locations')) return Response.json({ data: [{ id: 1, code: '01', name: 'Tỉnh test', type: 'PROVINCE', parentId: null }] });
    throw new Error('Unexpected fixture path');
  });
}
beforeEach(() => { for (const key of ['ADMIN_DATA_MODE', 'ADMIN_CATALOG_DATA_MODE', 'COMPANY_DATA_MODE']) vi.stubEnv(key, 'real'); vi.stubEnv('DATA_MODE', 'mock'); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe('Admin health and metrics: fixed Gateway sources', () => {
  it('exposes only checked Gateway/Redis states and discards circuit labels and raw payloads', async () => {
    const fetch = network(); const response = await handleAdminObservability(request('monitoring/health'), root); const data = await response.json();
    expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toContain('no-store');
    expect(data.services.map((s: { status: string }) => s.status)).toEqual(['UP', 'UP']);
    expect(JSON.stringify(data)).not.toMatch(/secret|private-service|CLOSED|Bearer/);
    expect(fetch.mock.calls.filter(([url]) => !String(url).endsWith('/auth/me')).map(([url]) => String(url))).toEqual(['http://gateway.test/health', 'http://gateway.test/health/ready']);
  });
  it('preserves Redis DOWN on readiness503 without claiming Gateway DOWN', async () => {
    network('ADMIN', url => url.pathname === '/health/ready' ? Response.json({ redis: 'down' }, { status: 503 }) : undefined);
    const data = await (await handleAdminObservability(request('monitoring/health'), root)).json();
    expect(data.services).toMatchObject([{ status: 'UP' }, { status: 'DOWN' }]);
  });
  it('reports unknown payloads and failed probes independently', async () => {
    const fetch = network('ADMIN', url => url.pathname === '/health' ? Response.json({ status: 'maybe' }) : url.pathname === '/health/ready' ? new Response('invalid-json') : undefined);
    expect((await (await handleAdminObservability(request('monitoring/health'), root)).json()).services).toMatchObject([{ status: 'UNKNOWN' }, { status: 'UNAVAILABLE' }]);
    fetch.mockRejectedValue(new Error('network unavailable'));
    expect((await handleAdminObservability(request('monitoring/health'), root)).status).toBe(503); // identity cannot be validated
  });
  it('calculates process-lifetime request count, HTTP5xx percentage and mean; never fabricates p95/CPU', () => {
    const parsed = parseGatewayMetrics(metrics); expect(parsed).toMatchObject({ source: 'gateway', scope: 'process-lifetime', requestCount: 10, serverErrorCount: 1, apiErrorRate: 10, averageLatencyMs: 25 });
    expect(parsed.p95LatencyMs).toBeUndefined(); expect(JSON.stringify(parsed)).not.toContain('private-internal');
  });
  it('accepts a true zero snapshot but does not invent averages or percentages without requests', () => {
    const parsed = parseGatewayMetrics('gateway_http_request_duration_ms_sum 0\ngateway_http_request_duration_ms_count 0');
    expect(parsed.requestCount).toBe(0); expect(parsed.apiErrorRate).toBeUndefined(); expect(parsed.averageLatencyMs).toBeUndefined();
  });
  it.each(['', metrics.replace('count 10', 'count 9'), metrics.replace('sum 250', 'sum NaN'), metrics.replace('sum 250', 'sum -1'), metrics + '\ngateway_http_request_duration_ms_count 10'])('rejects incomplete, inconsistent or invalid counters: %s', value => { expect(() => parseGatewayMetrics(value)).toThrow(); });
  it('maps upstream metrics failure to503 with no mock data', async () => {
    network('ADMIN', url => url.pathname === '/metrics' ? new Response('private error', { status: 500 }) : undefined);
    const response = await handleAdminObservability(request('stats/system-metrics'), root); expect(response.status).toBe(503); expect(await response.text()).not.toContain('private error');
  });
  it('accepts only snapshot parameters and enforces ADMIN before accessing monitoring', async () => {
    network(); expect((await handleAdminObservability(request('stats/system-metrics?from=2026-01-01'), root)).status).toBe(422);
    vi.restoreAllMocks(); const fetch = network('RECRUITER'); expect((await handleAdminObservability(request('monitoring/health'), root)).status).toBe(403); expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('Bounded exact status counts', () => {
  it('uses page totals/filters rather than scanning records or summing overlapping roles', async () => {
    const fetch = network(); const response = await handleAdminStatusBreakdown(request('stats/breakdown'), root); const data = await response.json();
    expect(response.status).toBe(200); expect(data.users).toMatchObject({ total: 10, candidates: 8, recruiters: 5, admins: 2 });
    expect(data.jobs).toMatchObject({ total: 8, includingDeleted: 12, softDeleted: 4, byStatus: { PENDING_REVIEW: 1, HIDDEN: 1 } });
    expect(data.industries).toEqual([{ id: '7', name: 'Công nghệ', companyCount: 5 }, { id: '8', name: 'Khác' }]); expect(data.finance).toEqual(finance);
    const pages = fetch.mock.calls.map(([url]) => new URL(String(url))).filter(url => /admin\/(users|jobs|companies)$/.test(url.pathname));
    expect(pages).toHaveLength(23); expect(pages.every(url => url.searchParams.get('size') === '1' && url.searchParams.get('page') === '0')).toBe(true);
    expect(pages.some(url => url.searchParams.get('status') === 'ACTIVE' && url.searchParams.get('locked') === 'false')).toBe(true);
  });
  it('keeps groups independent during Company outage and does not return fake zero values', async () => {
    network('ADMIN', url => url.pathname.endsWith('/admin/companies') ? new Response(null, { status: 503 }) : undefined);
    const data = await (await handleAdminStatusBreakdown(request('stats/breakdown'), root)).json();
    expect(data.companies).toBeUndefined(); expect(data.unavailableSections).toEqual(['companies']); expect(data.users.total).toBe(10);
  });
  it('does not disguise a backend authorization failure as unavailable statistics', async () => {
    network('ADMIN', url => url.pathname.endsWith('/admin/users') ? new Response(null, { status: 403 }) : undefined);
    expect((await handleAdminStatusBreakdown(request('stats/breakdown'), root)).status).toBe(403);
  });
  it('fails safely when every group fails, and rejects time filters unsupported by sources', async () => {
    network('ADMIN', () => new Response(null, { status: 503 }));
    expect((await handleAdminStatusBreakdown(request('stats/breakdown'), root)).status).toBe(503);
    expect((await handleAdminStatusBreakdown(request('stats/breakdown?from=2026-01-01'), root)).status).toBe(422);
  });
  it('does not show a negative soft-delete count from inconsistent snapshots', async () => {
    network('ADMIN', url => url.pathname.endsWith('/admin/jobs') && url.searchParams.has('includeDeleted') ? Response.json({ code: 200, data: { totalElements: 0 } }) : undefined);
    const data = await (await handleAdminStatusBreakdown(request('stats/breakdown'), root)).json(); expect(data.jobs).toBeUndefined(); expect(data.unavailableSections).toContain('jobs');
  });
});

describe('Catalog hierarchy and detail integration', () => {
  it('retains authoritative location levels and maps numeric IDs to strings', async () => {
    network(); const response = await handleAdminAdministrativeLocations(request('catalog/administrative-locations'), root);
    expect(await response.json()).toEqual({ source: 'jobs-administrative-locations', items: [{ id: '1', code: '01', name: 'Tỉnh test', type: 'PROVINCE' }] });
  });
  it('queries direct children only; rejects a mismatched parent response', async () => {
    const fetch = network('ADMIN', url => url.pathname.endsWith('job-locations') ? Response.json({ data: [{ id: 2, code: '0101', name: 'Xã test', type: 'WARD', parentId: 1 }] }) : undefined);
    const result = await handleAdminAdministrativeLocations(request('catalog/administrative-locations?parentId=1'), root);
    expect((await result.json()).items[0]).toMatchObject({ id: '2', parentId: '1', type: 'WARD' });
    expect(fetch.mock.calls.some(([url]) => String(url).endsWith('job-locations?parentId=1'))).toBe(true);
    expect((await handleAdminAdministrativeLocations(request('catalog/administrative-locations'), root)).status).toBe(503);
  });
  it.each(['parentId=0', 'parentId=abc', 'parentId=9007199254740992', 'parentId=1&parentId=2', 'target=http://internal'])('rejects invalid or unknown hierarchy query %s before business fetch', async params => {
    const fetch = network(); expect((await handleAdminAdministrativeLocations(request('catalog/administrative-locations?' + params), root)).status).toBe(422); expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('handles empty lists and upstream validation without inventing hierarchy', async () => {
    network('ADMIN', url => url.pathname.endsWith('job-locations') ? Response.json({ data: [] }) : undefined);
    expect((await (await handleAdminAdministrativeLocations(request('catalog/administrative-locations'), root)).json()).items).toEqual([]);
    vi.restoreAllMocks(); network('ADMIN', () => new Response(null, { status: 400 })); expect((await handleAdminAdministrativeLocations(request('catalog/administrative-locations?parentId=10'), root)).status).toBe(422);
  });
  it.each(['industries', 'skills', 'positions', 'locations'])('uses actual detail source for %s, without allowing unsupported writes', async type => {
    network('ADMIN', url => url.pathname.endsWith('/admin/industries/7') ? Response.json({ data: { id: 7, name: 'Ngành', companyCount: 4 } }) : url.pathname.endsWith('/skills/7') ? Response.json({ data: { skillId: 7, skillName: 'Kỹ năng' } }) : url.pathname.endsWith('/admin/job-categories/7') ? Response.json({ data: { categoryId: 7, categoryName: 'Vị trí', isActive: false } }) : url.pathname.endsWith('/admin/locations/7') ? Response.json({ code: 200, data: { id: 7, name: 'Địa điểm', region: 'Miền test' } }) : url.pathname.endsWith('/admin/locations/7/usage') ? Response.json({ code: 200, data: { locationId: 7, inUse: false, companyCount: 0 } }) : undefined);
    const response = type === 'positions' ? await handleAdminJobCategories(request('catalog/positions/7'), root) : await handleAdminCatalogService(request('catalog/' + type + '/7'), root);
    expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ id: '7', type });
  });
});

describe('Existing Admin regression and security', () => {
  it.each(['monitoring/health', 'stats/system-metrics', 'stats/breakdown', 'catalog/administrative-locations'])('BFF dispatch enforces non-ADMIN/anonymous denial for %s', async path => {
    network('CANDIDATE'); expect((await handleBffRequest(request(path))).status).toBe(403);
    expect((await handleBffRequest(new Request('http://localhost/api/bff/admin/' + path, { headers: { cookie: 'talentai_admin_mock=fake' } }))).status).toBe(401);
  });
  it('keeps working Dashboard groups when Company fails and protects timezone grouping', async () => {
    network('ADMIN', url => url.pathname.endsWith('/admin/companies') ? new Response(null, { status: 503 }) : url.pathname.endsWith('/admin/reports') ? Response.json({ code: 200, data: { totalElements: 2 } }) : undefined);
    const response = await handleAdminDashboard(request('stats/overview'), root); const data = await response.json();
    expect(response.status).toBe(200); expect(data.companies).toBeUndefined(); expect(data.revenue.total).toBe(500); expect(data.reports.open).toBe(2);
    vi.restoreAllMocks(); network('ADMIN', url => url.pathname.endsWith('/admin/companies') ? Response.json({ data: { content: [{ createdAt: '2026-11-20T18:00:00Z' }], totalElements: 1, totalPages: 1 } }) : undefined);
    expect((await (await handleAdminDashboard(request('stats/timeseries?metric=new_companies&from=2026-11-21&to=2026-11-21'), root)).json()).points).toEqual([{ date: '2026-11-21', value: 1 }]);
  });
  it('stops large company scans after the first page', async () => {
    const fetch = network('ADMIN', url => url.pathname.endsWith('/admin/companies') ? Response.json({ data: { content: [], totalElements: 1001, totalPages: 11 } }) : undefined);
    expect((await handleAdminDashboard(request('stats/timeseries?metric=new_companies'), root)).status).toBe(503); expect(fetch.mock.calls.filter(([url]) => String(url).includes('/admin/companies'))).toHaveLength(1);
  });
  it('only returns known status changes in audit detail, never raw before/after secrets', async () => {
    network('ADMIN', url => url.pathname.endsWith('/admin/audit-logs/' + uid) ? Response.json({ data: { id: uid, actorRole: 'ADMIN', action: 'RESTORE', resourceType: 'COMPANY', oldValue: 'SUSPENDED', newValue: 'ACTIVE', createdAt: '2026-12-01T12:00:00Z', ipAddress: 'private-ip', userAgent: 'private-agent' } }) : undefined);
    const data = await (await handleAdminDashboard(request('activity-logs/' + uid), root)).json(); expect(data.stateChange).toEqual({ before: 'SUSPENDED', after: 'ACTIVE' }); expect(JSON.stringify(data)).not.toMatch(/private-ip|private-agent/);
    vi.restoreAllMocks(); network('ADMIN', url => url.pathname.includes('/admin/audit-logs/') ? Response.json({ data: { id: uid, actorRole: 'ADMIN', action: 'UPDATE', oldValue: '{"token":"secret"}', newValue: 'password=secret', createdAt: '2026-12-01T12:00:00Z' } }) : undefined);
    const clean = await (await handleAdminDashboard(request('activity-logs/' + uid), root)).json(); expect(clean.stateChange).toBeUndefined(); expect(JSON.stringify(clean)).not.toContain('secret');
  });
});
