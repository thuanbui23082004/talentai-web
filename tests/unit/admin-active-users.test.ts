import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { handleMockRequest } from '@/server/bff/mock-adapter';
import { handleBffRequest } from '@/server/bff/handler';
import {
  handleAdminActiveUsers,
  parseRetryAfterSeconds,
} from '@/server/bff/admin/active-users-service';
import { getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';
import { mockActiveUsers } from '@/mocks/fixtures/admin-monitoring';
import { activeUsersDataSchema } from '@/features/admin/schemas/active-users';
import { parseClientRetryAfter } from '@/features/admin/services/active-users';

const ROOT = 'http://gateway.test/api/v1';
const ADMIN_ID = '00000000-0000-4000-8000-000000000901';

function mockCall(
  path: string,
  method = 'GET',
  headers: Record<string, string> = {},
  cookie = 'talentai_mock_admin_session=ccu-test',
) {
  return handleMockRequest(
    new NextRequest(`http://localhost/api/bff/${path}`, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...headers },
    }),
    path.split('?')[0],
  );
}

function realRequest(path = 'active-users', method = 'GET', cookie = 'access_token=ccu-token') {
  return new Request(`http://localhost/api/bff/admin/${path}`, {
    method,
    headers: cookie ? { cookie } : {},
  });
}

function stubGateway(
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
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ccu-token');
    expect(init?.cache).toBe('no-store');
    const custom = handler?.(url, init);
    if (custom) return custom;
    throw new Error(`Unexpected upstream call: ${url.href}`);
  });
}

beforeEach(() => {
  getRecruiterMockStore().sessions.set('ccu-test', {
    role: 'admin',
    csrf: 'ccu-csrf',
    userId: ADMIN_ID,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('Active Users CCU helpers & mock BFF', () => {
  it('parses and clamps Retry-After seconds safely', () => {
    expect(parseRetryAfterSeconds('45')).toBe(45);
    expect(parseRetryAfterSeconds('1')).toBe(5);
    expect(parseRetryAfterSeconds('999')).toBe(300);
    expect(parseRetryAfterSeconds(null)).toBe(30);
    expect(parseRetryAfterSeconds('invalid')).toBe(30);
    expect(parseClientRetryAfter('20')).toBe(20);
    expect(parseClientRetryAfter(null)).toBe(30);
  });

  it('returns mock CCU data with no-store header and supports disabled/empty scenario', async () => {
    const res = await mockCall('admin/active-users');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(activeUsersDataSchema.parse(await res.json())).toEqual(mockActiveUsers);

    const disabled = await mockCall('admin/active-users', 'GET', { 'x-mock-scenario': 'empty' });
    expect(disabled.status).toBe(200);
    expect(activeUsersDataSchema.parse(await disabled.json())).toMatchObject({
      enabled: false,
      inFlightRequests: 0,
      windows: { '5m': { authenticated: 0, guests: 0, total: 0 } },
    });
  });

  it('rejects query params, non-GET methods and unauthorized sessions in mock mode', async () => {
    expect((await mockCall('admin/active-users?window=5m')).status).toBe(422);
    expect((await mockCall('admin/active-users', 'POST')).status).toBe(405);
    expect((await mockCall('admin/active-users', 'GET', {}, '')).status).toBe(401);

    getRecruiterMockStore().sessions.set('ccu-recruiter', { role: 'recruiter', csrf: 'x' });
    expect(
      (await mockCall('admin/active-users', 'GET', {}, 'talentai_mock_admin_session=ccu-recruiter'))
        .status,
    ).toBe(403);
  });
});

describe('Active Users CCU real BFF adapter', () => {
  beforeEach(() => {
    vi.stubEnv('DATA_MODE', 'mock');
    vi.stubEnv('ADMIN_DATA_MODE', 'real');
  });

  it('forwards Bearer token with cache no-store and unwraps { success: true, data }', async () => {
    stubGateway('ADMIN', (url) => {
      if (url.pathname.endsWith('/admin/active-users')) {
        return Response.json({ success: true, data: mockActiveUsers });
      }
      return undefined;
    });

    const res = await handleBffRequest(realRequest());
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(activeUsersDataSchema.parse(await res.json())).toMatchObject({
      enabled: true,
      inFlightRequests: 6,
      windows: {
        '1m': { authenticated: 18, guests: 9, total: 27 },
        '5m': { authenticated: 42, guests: 21, total: 63 },
        '15m': { authenticated: 89, guests: 47, total: 136 },
      },
    });
  });

  it('preserves Retry-After header on 429 and returns 503 safely when Redis/Gateway is unavailable', async () => {
    stubGateway('ADMIN', () => new Response('rate limit', { status: 429, headers: { 'Retry-After': '45' } }));
    const limited = await handleAdminActiveUsers(realRequest(), ROOT);
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('45');
    expect(limited.headers.get('cache-control')).toContain('no-store');

    vi.restoreAllMocks();
    stubGateway('ADMIN', () => new Response('redis password leak', { status: 503 }));
    const unavailable = await handleAdminActiveUsers(realRequest(), ROOT);
    expect(unavailable.status).toBe(503);
    expect(await unavailable.text()).not.toContain('redis password leak');
  });

  it('enforces ADMIN role, rejects query params and write methods before calling upstream', async () => {
    const fetchSpy = stubGateway('CANDIDATE');
    expect((await handleBffRequest(realRequest())).status).toBe(403);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    expect((await handleBffRequest(realRequest('active-users', 'GET', ''))).status).toBe(401);
    expect((await handleAdminActiveUsers(realRequest('active-users?foo=1'), ROOT)).status).toBe(422);
    expect((await handleAdminActiveUsers(realRequest('active-users', 'POST'), ROOT)).status).toBe(405);
  });
});
