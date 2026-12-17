import { afterEach, expect, test, vi } from 'vitest';
import { handleBffRequest } from '@/server/bff/handler';
import { envSchema, getBackendTimeoutMs } from '@/lib/env';
import { adminIntegration } from '@/server/bff/admin/integration-service';
import { csrfTokenFor } from '@/server/bff/auth/cookies';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });
function network(role = 'ADMIN') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async url => {
    if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: { id: '10000000-0000-4000-8000-000000000001', email: 'admin@example.test', displayName: 'Admin', status: 'ACTIVE', roles: [role] } } });
    throw new Error('Unavailable features must not call upstream business APIs');
  });
}
function real() { vi.stubEnv('DATA_MODE', 'mock'); vi.stubEnv('ADMIN_DATA_MODE', 'real'); vi.stubEnv('ADMIN_CATALOG_DATA_MODE', 'real'); vi.stubEnv('COMPANY_DATA_MODE', 'real'); }
const request = (path: string, method = 'GET') => new Request(`http://localhost/api/bff/admin/${path}`, { method, headers: { cookie: 'access_token=admin-test', 'X-CSRF-Token': csrfTokenFor({ access: 'admin-test' }) } });

test('reports real users/jobs adapters while keeping unsupported controls explicit', () => {
  real();
  const result = adminIntegration();
  expect(result.areas.find(item => item.area === 'users')?.state).toBe('real');
  expect(result.areas.find(item => item.area === 'jobs')?.state).toBe('real');
  expect(result.areas.find(item => item.area === 'companies')?.state).toBe('real');
  expect(result.catalog.find(item => item.type === 'skills')).toMatchObject({ writable: true, status: false, description: false });
  expect(result.catalog.find(item => item.type === 'locations')).toMatchObject({ writable: true, status: false, description: false });
});
test('real admin configuration never falls through to mock users/jobs or unknown mutations', async () => {
  real(); const fetch = network();
  for (const path of ['users', 'users/10000000-0000-4000-8000-000000000001', 'jobs', 'system-logs', 'anomalies', 'anomalies/summary', 'stats/applications']) {
    const result = await handleBffRequest(request(path));
    expect(result.status).toBe(503);
    expect((await result.json()).error.code).toBe('SERVICE_UNAVAILABLE');
  }
  expect((await handleBffRequest(request('jobs/10000000-0000-4000-8000-000000000001/approve', 'POST'))).status).toBe(422);
  expect(fetch.mock.calls.some(([url]) => String(url).includes('/admin/users'))).toBe(true);
  expect(fetch.mock.calls.some(([url]) => String(url).includes('/admin/jobs'))).toBe(true);
  expect(fetch.mock.calls.some(([url]) => String(url).includes('/admin/system-logs'))).toBe(true);
  expect(fetch.mock.calls.some(([url]) => String(url).includes('/admin/anomalies'))).toBe(true);
  expect(fetch.mock.calls.some(([url]) => String(url).includes('/admin/anomalies/summary'))).toBe(true);
});
test('integration and unavailable routes verify real identity, role and CSRF', async () => {
  real(); network('CANDIDATE');
  expect((await handleBffRequest(request('integration'))).status).toBe(403);
  expect((await handleBffRequest(request('users'))).status).toBe(403);
  expect((await handleBffRequest(new Request('http://localhost/api/bff/admin/users'))).status).toBe(401);
  expect((await handleBffRequest(new Request('http://localhost/api/bff/admin/users/a/lock', { method: 'POST' }))).status).toBe(422);
});
test('mock areas are explicitly identified as illustrative', () => {
  vi.stubEnv('DATA_MODE', 'mock'); vi.stubEnv('ADMIN_DATA_MODE', 'mock'); vi.stubEnv('COMPANY_DATA_MODE', 'mock'); vi.stubEnv('ADMIN_CATALOG_DATA_MODE', 'mock');
  expect(adminIntegration().areas.every(item => item.state === 'mock' && item.message.includes('minh họa'))).toBe(true);
});

test('remote development timeout is bounded and leaves existing defaults when unset', () => {
  vi.stubEnv('BACKEND_TIMEOUT_MS', '');
  expect(getBackendTimeoutMs(5000)).toBe(5000);
  vi.stubEnv('BACKEND_TIMEOUT_MS', '20000');
  expect(getBackendTimeoutMs()).toBe(20000);
  expect(envSchema.safeParse({ BACKEND_TIMEOUT_MS: 0 }).success).toBe(false);
  expect(envSchema.safeParse({ BACKEND_TIMEOUT_MS: 60001 }).success).toBe(false);
});
