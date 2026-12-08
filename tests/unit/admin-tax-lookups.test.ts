import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { handleBffRequest } from '@/server/bff/handler';
import { handleAdminTaxLookup } from '@/server/bff/admin/tax-lookup-service';
import { handleAdminRequest } from '@/server/bff/admin/admin-handler';
import { businessTaxCodeSchema, householdBusinessCodeSchema } from '@/features/admin/schemas/companies';

const base = 'http://gateway.test/api/v1', token = 'tax-unit-token';
const userId = '10000000-0000-4000-8000-000000000001';
const rows = [{ code: '6201', name: 'Software', isMain: true }];
const household = { code: '000000000000', name: 'Test household', ownerName: 'Test owner', address: null, taxDepartment: null, status: null, isActive: false };
function request(path: string, method = 'GET') { return new Request('http://localhost/api/bff/admin/tax-lookup/' + path, { method, headers: { cookie: 'access_token=' + token } }); }
function network(response: () => Response, role = 'ADMIN') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (String(input).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: {
      id: userId, displayName: 'Unit admin', email: 'unit@example.test', status: 'ACTIVE', roles: [role],
    } } });
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + token);
    expect(init?.cache).toBe('no-store');
    return response();
  });
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });
describe('admin business lookup schemas', () => {
  it('matches backend business and branch code formats and normalization', () => {
    for (const code of ['0000000000', '0000000000001', '0000000000-001', ' 000 0000000 ']) expect(businessTaxCodeSchema.safeParse(code).success).toBe(true);
    for (const code of ['abc', '123', '00000000000', '00000000000000', 'http://evil']) expect(businessTaxCodeSchema.safeParse(code).success).toBe(false);
  });
  it('accepts only normalized household codes with exactly 12 digits and preserves leading zeros', () => {
    expect(householdBusinessCodeSchema.parse(' 000 000 000 000 ')).toBe('000000000000');
    for (const code of ['', '0000000000', '00000000000', '0000000000000', '0000000000-001', '00000000000a']) expect(householdBusinessCodeSchema.safeParse(code).success).toBe(false);
  });
});
describe('real lookup BFF', () => {
  it('dispatches industry lookup through gateway while the global default stays mock', async () => {
    vi.stubEnv('DATA_MODE', 'mock'); vi.stubEnv('ADMIN_DATA_MODE', 'real'); vi.stubEnv('COMPANY_DATA_MODE', 'real'); vi.stubEnv('BACKEND_API_URL', base);
    const fetch = network(() => Response.json({ data: rows, secret: 'PRIVATE' }));
    const response = await handleBffRequest(request('industries/0000000000-001'));
    expect(response.status).toBe(200); expect(await response.json()).toEqual(rows);
    expect(fetch.mock.calls.at(-1)?.[0]).toBe(base + '/tax-lookup/0000000000-001/industries');
  });
  it('maps household data, strips unknown fields and preserves inactive rather than inventing active', async () => {
    const fetch = network(() => Response.json({ data: { ...household, token: 'PRIVATE' } }));
    const response = await handleAdminTaxLookup(request('household-business/000000000000'), base);
    expect(await response.json()).toEqual({ code: household.code, name: household.name, ownerName: household.ownerName, isActive: false });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(fetch.mock.calls.at(-1)?.[0]).toBe(base + '/tax-lookup/household-business/000000000000');
  });
  it('returns an empty industry list without mock fallback', async () => {
    network(() => Response.json({ data: [] }));
    expect(await (await handleAdminTaxLookup(request('industries/0000000000'), base)).json()).toEqual([]);
  });
  it.each(['CANDIDATE', 'RECRUITER'])('rejects %s before any lookup', async role => {
    const fetch = network(() => { throw new Error('must not call'); }, role);
    expect((await handleAdminTaxLookup(request('industries/0000000000'), base)).status).toBe(403);
    expect((await handleAdminTaxLookup(request('household-business/000000000000'), base)).status).toBe(403);
    expect(fetch.mock.calls.every(([url]) => String(url).endsWith('/auth/me'))).toBe(true);
  });
  it('rejects missing session, unsafe codes, unknown query and write methods', async () => {
    const fetch = network(() => { throw new Error('must not call'); });
    expect((await handleAdminTaxLookup(new Request('http://localhost/api/bff/admin/tax-lookup/industries/0000000000'), base)).status).toBe(401);
    for (const path of ['industries/bad', 'household-business/0000000000-001', 'industries/0000000000?url=http://evil']) expect((await handleAdminTaxLookup(request(path), base)).status).toBe(422);
    expect((await handleAdminTaxLookup(request('industries/0000000000', 'POST'), base)).status).toBe(405);
    expect(fetch.mock.calls.every(([url]) => String(url).endsWith('/auth/me'))).toBe(true);
  });
  it.each([400, 401, 403, 404, 429, 500])('normalizes upstream HTTP %s and never exposes raw provider errors', async status => {
    network(() => Response.json({ message: 'PRIVATE_PROVIDER_PAYLOAD' }, { status }));
    const response = await handleAdminTaxLookup(request('industries/0000000000'), base);
    expect(response.status).toBe(status === 400 ? 422 : status === 500 ? 503 : status);
    expect(await response.text()).not.toContain('PRIVATE_PROVIDER');
  });
  it.each(['0000000000', '00000000000', '0000000000000'])('rejects household code %s before contacting the backend', async code => {
    const fetch = network(() => { throw new Error('must not call'); });
    expect((await handleAdminTaxLookup(request('household-business/' + code), base)).status).toBe(422);
    expect(fetch.mock.calls.every(([url]) => String(url).endsWith('/auth/me'))).toBe(true);
  });
  it.each([
    { code: '111111111111', name: 'wrong', isActive: true },
    { code: '000000000000', name: '', isActive: true },
    { code: '000000000000', name: 'missing boolean' },
  ])('rejects malformed or mismatched household response', async data => {
    network(() => Response.json({ data }));
    expect((await handleAdminTaxLookup(request('household-business/000000000000'), base)).status).toBe(503);
  });
  it('rejects malformed industry rows rather than hiding schema errors', async () => {
    network(() => Response.json({ data: [{ code: '6201', name: 'X', isMain: 'true' }] }));
    expect((await handleAdminTaxLookup(request('industries/0000000000'), base)).status).toBe(503);
  });
  it('handles network failure without returning illustrative results', async () => {
    network(() => { throw new Error('PRIVATE_NETWORK_ERROR'); });
    const response = await handleAdminTaxLookup(request('household-business/000000000000'), base);
    expect(response.status).toBe(503); expect(await response.text()).not.toContain('PRIVATE_NETWORK_ERROR');
  });
});
describe('explicit mock preview', () => {
  it('supports sample/empty/missing states under the existing Admin session guard', async () => {
    const session = { role: 'admin' as const, userId, csrf: 'unit-csrf' };
    const path = 'admin/tax-lookup/industries/0000000000';
    const req = new NextRequest('http://localhost/api/bff/' + path);
    expect((await handleAdminRequest(req, path, { ...session, role: 'candidate' }))?.status).toBe(403);
    expect((await (await handleAdminRequest(req, path, session))!.json())[0].name).toContain('minh họa');
    const empty = new NextRequest(req.url, { headers: { 'x-mock-scenario': 'empty' } });
    expect(await (await handleAdminRequest(empty, path, session))!.json()).toEqual([]);
    const missingPath = 'admin/tax-lookup/household-business/000000000000';
    expect((await handleAdminRequest(new NextRequest('http://localhost/api/bff/' + missingPath, { headers: { 'x-mock-scenario': 'empty' } }), missingPath, session))?.status).toBe(404);
  });
  it('uses the same household code validation in mock and real mode', async () => {
    const session = { role: 'admin' as const, userId, csrf: 'unit-csrf' };
    for (const code of ['0000000000', '00000000000', '000000000000', '0000000000000']) {
      const path = 'admin/tax-lookup/household-business/' + code;
      const response = await handleAdminRequest(new NextRequest('http://localhost/api/bff/' + path), path, session);
      expect(response?.status).toBe(code.length === 12 ? 200 : 422);
      if (response?.ok) expect((await response.json()).code).toBe(code);
    }
  });
});
