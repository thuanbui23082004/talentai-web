import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { handleAdminDashboard, isAdminDashboardRequest } from '@/server/bff/admin/dashboard-service';
import { handleAdminCatalogService } from '@/server/bff/admin/catalog-service';
import { handleAdminCompanyVerification } from '@/server/bff/admin/company-verification-service';
import { handleBffRequest } from '@/server/bff/handler';
import { handleAdminRequest } from '@/server/bff/admin/admin-handler';
import { getAdminActivity } from '@/server/bff/admin/admin-users-store';

const base = 'http://gateway.test/api/v1', token = 'audit-unit-token';
const id = '10000000-0000-4000-8000-000000000002';
const actor = '10000000-0000-4000-8000-000000000001';
const companyId = '10000000-0000-4000-8000-000000000003';
const log = { id, actorId: actor, actorRole: 'ROLE_ADMIN', action: 'UPDATE_INDUSTRY', resourceType: 'INDUSTRY',
  resourceId: '12', description: 'Updated description from detail endpoint', createdAt: '2026-11-29T01:02:03Z',
  oldValue: 'PRIVATE_OLD_VALUE', newValue: 'PRIVATE_NEW_VALUE', ipAddress: 'PRIVATE_IP', userAgent: 'PRIVATE_AGENT' };
const request = (path: string, method = 'GET') => new Request('http://localhost/api/bff/admin/' + path, { method, headers: { cookie: 'access_token=' + token } });
function network(respond: (url: string, init?: RequestInit) => Response, role = 'ADMIN') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: {
      id: actor, displayName: 'Unit admin', email: 'unit@example.test', status: 'ACTIVE', roles: [role],
    } } });
    if (String(url).startsWith(base)) expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + token);
    return respond(String(url), init);
  });
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe('existing audit detail panel uses the real detail API', () => {
  it('dispatches detail before unavailable admin routing and retains only display fields', async () => {
    vi.stubEnv('COMPANY_DATA_MODE', 'real'); vi.stubEnv('ADMIN_DATA_MODE', 'real'); vi.stubEnv('DATA_MODE', 'mock');
    vi.stubEnv('BACKEND_API_URL', base);
    const fetch = network(url => { expect(url).toBe(base + '/admin/audit-logs/' + id); return Response.json({ data: log }); });
    expect(isAdminDashboardRequest(request('activity-logs/' + id))).toBe(true);
    const response = await handleBffRequest(request('activity-logs/' + id));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    const body = await response.json();
    expect(body).toMatchObject({ id, actorId: actor, actorRole: 'admin', targetType: 'catalog', targetId: '12', metadata: { note: log.description } });
    expect(JSON.stringify(body)).not.toContain('PRIVATE_');
    expect(fetch.mock.calls.filter(([url]) => String(url).includes('/admin/audit-logs/'))).toHaveLength(1);
  });
  it.each(['CANDIDATE', 'RECRUITER'])('denies %s before requesting business data', async role => {
    const fetch = network(() => { throw new Error('must not call'); }, role);
    expect((await handleAdminDashboard(request('activity-logs/' + id), base)).status).toBe(403);
    expect(fetch.mock.calls).toHaveLength(1);
  });
  it('denies anonymous detail requests', async () => {
    const fetch = network(() => { throw new Error('must not call'); });
    expect((await handleAdminDashboard(new Request('http://localhost/api/bff/admin/activity-logs/' + id), base)).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([401, 403, 404, 429, 500])('maps backend HTTP %s without leaking errors or falling back to mock', async status => {
    network(() => Response.json({ message: 'PRIVATE_SQL' }, { status }));
    const response = await handleAdminDashboard(request('activity-logs/' + id), base);
    expect(response.status).toBe(status === 500 ? 503 : status);
    expect(await response.text()).not.toContain('PRIVATE_SQL');
  });
  it('rejects malformed IDs, query strings and writes without upstream calls', async () => {
    const fetch = network(() => { throw new Error('must not call'); });
    expect((await handleAdminDashboard(request('activity-logs/bad'), base)).status).toBe(422);
    expect((await handleAdminDashboard(request('activity-logs/' + id + '?role=admin'), base)).status).toBe(422);
    expect((await handleAdminDashboard(request('activity-logs/' + id, 'POST'), base)).status).toBe(405);
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([{ ...log, id: actor }, { ...log, actorRole: 'USER' }, { ...log, createdAt: 'bad-date' }])('refuses mismatched/non-admin/invalid upstream records', async value => {
    network(() => Response.json({ data: value }));
    const response = await handleAdminDashboard(request('activity-logs/' + id), base);
    expect([404, 503]).toContain(response.status);
  });
  it('retains the existing mock detail contract behind the common role guard', async () => {
    const entry = getAdminActivity().find(row => row.actorRole === 'admin')!;
    const req = new NextRequest('http://localhost/api/bff/admin/activity-logs/' + entry.id);
    expect((await handleAdminRequest(req, 'admin/activity-logs/' + entry.id, { role: 'candidate', userId: actor, csrf: 'unit' }))?.status).toBe(403);
    const response = await handleAdminRequest(req, 'admin/activity-logs/' + entry.id, { role: 'admin', userId: actor, csrf: 'unit' });
    expect(response?.status).toBe(200); expect(await response!.json()).toMatchObject({ id: entry.id });
  });
});

describe('location table reads the Admin location API', () => {
  beforeEach(() => vi.stubEnv('ADMIN_CATALOG_DATA_MODE', 'real'));
  it('maps names/IDs and applies search and pagination', async () => {
    network(url => { expect(url).toBe(base + '/admin/locations'); return Response.json({ code: 200, data: [
      { id: 1, name: 'Hà Nội', region: 'North' }, { id: 2, name: 'Đà Nẵng' }, { id: 3, name: 'Hà Nam' },
    ] }); });
    const response = await handleAdminCatalogService(request('catalog/locations?q=Hà&page=2&pageSize=1'), base);
    expect(await response.json()).toMatchObject({ items: [{ id: '3', name: 'Hà Nam', type: 'locations' }], meta: { totalItems: 2, totalPages: 2, page: 2 } });
  });
  it('returns real empty data, never illustrative locations', async () => {
    network(() => Response.json({ code: 200, data: [] }));
    expect(await (await handleAdminCatalogService(request('catalog/locations'), base)).json()).toMatchObject({ items: [], meta: { totalItems: 0 } });
  });
  it('denies non-admin location reads and writes without CSRF', async () => {
    const fetch = network(() => { throw new Error('must not call'); }, 'CANDIDATE');
    expect((await handleAdminCatalogService(request('catalog/locations'), base)).status).toBe(403);
    expect((await handleAdminCatalogService(request('catalog/locations', 'POST'), base)).status).toBe(403);
    expect(fetch.mock.calls).toHaveLength(1);
  });
});

describe('existing company chart supports its day/week/month controls', () => {
  it.each([['week', '2026-11-23'], ['month', '2026-11-01']])('groups real company dates by %s', async (interval, bucket) => {
    network(() => Response.json({ data: { content: [{ createdAt: '2026-11-27T00:00:00Z' }, { createdAt: '2026-11-28T00:00:00Z' }], totalElements: 2, totalPages: 1 } }));
    const response = await handleAdminDashboard(request('stats/timeseries?metric=new_companies&interval=' + interval), base);
    expect(await response.json()).toMatchObject({ interval, points: [{ date: bucket, value: 2 }] });
  });
  it('fails instead of publishing truncated company totals', async () => {
    network(() => Response.json({ data: { content: [], totalElements: 10001, totalPages: 101 } }));
    expect((await handleAdminDashboard(request('stats/timeseries?metric=new_companies'), base)).status).toBe(503);
  });
  it('keeps unsupported statistics unavailable in real mode', async () => {
    vi.stubEnv('DATA_MODE', 'mock'); vi.stubEnv('ADMIN_DATA_MODE', 'real');
    const fetch = network(() => { throw new Error('must not call'); });
    expect((await handleBffRequest(request('stats/recruitment'))).status).toBe(503);
    expect(fetch.mock.calls).toHaveLength(1);
  });
});

describe('existing document viewer accepts backend-supported WEBP', () => {
  it('proxies WEBP bytes but strips storage URL and bearer on external fetch', async () => {
    network((url, init) => {
      if (url.endsWith('/documents')) return Response.json({ data: [{ id, companyId, documentType: 'BUSINESS_REGISTRATION', fileName: 'test.webp',
        fileUrl: 'https://res.cloudinary.com/demo/image/upload/test.webp', fileSize: 4, mimeType: 'image/webp', status: 'PENDING' }] });
      expect(new Headers(init?.headers).has('Authorization')).toBe(false);
      return new Response(new Uint8Array([82, 73, 70, 70]), { headers: { 'content-type': 'image/webp' } });
    });
    const response = await handleAdminCompanyVerification(request('companies/' + companyId + '/documents/' + id), base);
    expect(response.status).toBe(200); expect(response.headers.get('Content-Type')).toBe('image/webp');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect((await response.arrayBuffer()).byteLength).toBe(4);
  });
});
