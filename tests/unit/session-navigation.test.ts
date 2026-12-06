import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { proxy } from '@/proxy';
import { readServerSession } from '@/server/bff/auth/session';
import { handleAuthRequest } from '@/server/bff/auth/handler';

vi.mock('@/server/bff/auth/session', () => ({ readServerSession: vi.fn() }));
vi.mock('@/server/bff/auth/handler', () => ({ handleAuthRequest: vi.fn() }));
afterEach(() => vi.resetAllMocks());
const request = () => new NextRequest('http://localhost/recruiter/jobs/create', { headers: { cookie: 'refresh_token=old' } });

it('forwards refreshed cookies to both server rendering and the browser without redirecting', async () => {
  vi.mocked(readServerSession).mockResolvedValue(null);
  const renewed = NextResponse.json({});
  renewed.cookies.set('access_token', 'new-access', { httpOnly: true, path: '/' });
  renewed.cookies.set('refresh_token', 'new-refresh', { httpOnly: true, path: '/' });
  vi.mocked(handleAuthRequest).mockResolvedValue(renewed);
  const response = await proxy(request());
  expect(response.headers.get('location')).toBeNull();
  expect(response.headers.get('x-middleware-request-cookie')).toContain('access_token=new-access');
  expect(response.headers.get('set-cookie')).toContain('refresh_token=new-refresh');
  expect(response.headers.get('set-cookie')).toContain('HttpOnly');
});

it('keeps cookies on outages instead of redirecting to login', async () => {
  vi.mocked(handleAuthRequest).mockRejectedValue(new Error('offline'));
  const response = await proxy(request());
  expect(response.status).toBe(503);
  expect(response.headers.get('location')).toBeNull();
  expect(response.cookies.getAll()).toEqual([]);
  expect(response.headers.get('x-middleware-rewrite')).toContain('/session-unavailable?');
});

it('does not introspect an access cookie in proxy, leaving identity verification to the guard', async () => {
  const response = await proxy(new NextRequest('http://localhost/recruiter/jobs', { headers: { cookie: 'access_token=untrusted-token; refresh_token=refresh' } }));
  expect(response.headers.get('x-middleware-next')).toBe('1');
  expect(response.headers.get('x-middleware-request-x-talentai-return-path')).toBe('/recruiter/jobs');
  expect(vi.mocked(readServerSession)).not.toHaveBeenCalled();
  expect(vi.mocked(handleAuthRequest)).not.toHaveBeenCalled();
});

it('preserves filters and cookies when restoring a missing access cookie is rate limited', async () => {
  vi.mocked(handleAuthRequest).mockResolvedValue(NextResponse.json({}, { status: 429, headers: { 'Retry-After': '42' } }));
  const response = await proxy(new NextRequest('http://localhost/recruiter/payment-history?status=CREATED&page=2', { headers: { cookie: 'refresh_token=refresh' } }));
  expect(response.status).toBe(429);
  expect(response.headers.get('Retry-After')).toBe('42');
  expect(response.headers.get('Cache-Control')).toContain('no-store');
  expect(response.headers.get('location')).toBeNull();
  expect(response.cookies.getAll()).toEqual([]);
  expect(vi.mocked(readServerSession)).not.toHaveBeenCalled();
  const target = new URL(response.headers.get('x-middleware-rewrite')!);
  expect(target.pathname).toBe('/session-unavailable');
  expect(target.searchParams.get('next')).toBe('/recruiter/payment-history?status=CREATED&page=2');
  expect(target.searchParams.get('reason')).toBe('rate-limited');
});

it('keeps the refresh rate limit and Retry-After without treating it as an expired login', async () => {
  vi.mocked(readServerSession).mockResolvedValue(null);
  vi.mocked(handleAuthRequest).mockResolvedValue(NextResponse.json({}, { status: 429, headers: { 'Retry-After': '30' } }));
  const response = await proxy(request());
  expect(response.status).toBe(429);
  expect(response.headers.get('Retry-After')).toBe('30');
  expect(response.cookies.getAll()).toEqual([]);
  expect(response.headers.get('location')).toBeNull();
});

it('redirects to login when refresh has expired', async () => {
  vi.mocked(readServerSession).mockResolvedValue(null);
  const expired = NextResponse.json({}, { status: 401 });
  expired.cookies.set('refresh_token', '', { maxAge: 0, path: '/' });
  vi.mocked(handleAuthRequest).mockResolvedValue(expired);
  const response = await proxy(request());
  expect(response.headers.get('location')).toBe('http://localhost/login?reason=expired');
  expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
});
