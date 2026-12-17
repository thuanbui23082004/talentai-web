import { afterEach, expect, it, vi } from 'vitest';
import { callAuth } from '@/server/bff/auth/backend';
import { readRequestIdentity, readServerSession } from '@/server/bff/auth/session';
import { AuthServiceError, authRetryAfter } from '@/server/bff/auth/service-error';
import { sessionReturnPath } from '@/lib/auth/recovery';
import { handleAuthRequest } from '@/server/bff/auth/handler';
import { csrfTokenFor } from '@/server/bff/auth/cookies';

vi.mock('@/lib/env', async importOriginal => ({
    ...await importOriginal<typeof import('@/lib/env')>(),
    getAuthApiUrl: () => 'https://auth.test/api/v1',
}));
afterEach(() => vi.restoreAllMocks());

it('groups sibling BFF reads before dispatch and verifies again after the group resolves', async () => {
    const network = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: 401 }));
    const read = (path: string) => readRequestIdentity(new Request('https://web.test/' + path, {
        headers: { cookie: 'access_token=burst-test' },
    }));
    const first = read('notifications');
    await Promise.resolve();
    expect(network).not.toHaveBeenCalled();
    expect(await Promise.all([first, read('conversations')])).toEqual([null, null]);
    expect(network).toHaveBeenCalledTimes(1);
    await read('notifications');
    expect(network).toHaveBeenCalledTimes(2);
});

it('respects the retry deadline per token and retries verification when it expires', async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const network = vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '30' } }))
        .mockImplementation(async () => new Response(null, { status: 401 }));
    const read = (token: string) => callAuth('https://auth.test', 'me', undefined, token);
    expect((await read('limited')).status).toBe(429);
    clock.mockReturnValue(now + 12000);
    expect((await read('limited')).headers.get('Retry-After')).toBe('18');
    expect(network).toHaveBeenCalledTimes(1);
    expect((await read('independent')).status).toBe(401);
    clock.mockReturnValue(now + 30000);
    expect((await read('limited')).status).toBe(401);
    expect(network).toHaveBeenCalledTimes(3);
});

it.each([
    ['', 'UNAUTHENTICATED'],
    ['refresh_token=refresh-only', 'SESSION_EXPIRED'],
])('reports CSRF cookie readiness without contacting auth: %s', async (cookie, code) => {
    const network = vi.spyOn(globalThis, 'fetch');
    const response = await handleAuthRequest(new Request('https://web.test/api/bff/auth/csrf', { headers: { cookie } }));
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe(code);
    expect(network).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie()).toEqual([]);
});

it('coalesces concurrent profile reads while giving every caller an independent response', async () => {
    let resolve!: (response: Response) => void;
    const network = vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise<Response>(done => { resolve = done; }));
    const first = callAuth('https://auth.test/api/v1', 'me', undefined, 'same-token');
    const second = callAuth('https://auth.test/api/v1', 'me', undefined, 'same-token');
    expect(network).toHaveBeenCalledTimes(1);
    resolve(Response.json({ id: 'verified-user' }));
    const [one, two] = await Promise.all([first, second]);
    expect(one).not.toBe(two);
    one.headers.set('X-Caller', 'one');
    expect(two.headers.has('X-Caller')).toBe(false);
    expect(await Promise.all([one.json(), two.json()])).toEqual([{ id: 'verified-user' }, { id: 'verified-user' }]);
    network.mockResolvedValue(Response.json({ id: 'changed-or-revoked-user' }));
    expect(await (await callAuth('https://auth.test/api/v1', 'me', undefined, 'same-token')).json()).toEqual({ id: 'changed-or-revoked-user' });
    expect(network).toHaveBeenCalledTimes(2);
});

it('never shares profiles across tokens or backends, and never coalesces mutations', async () => {
    const network = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({}));
    await Promise.all([
        callAuth('https://auth.test', 'me', undefined, 'one'),
        callAuth('https://auth.test', 'me', undefined, 'two'),
        callAuth('https://other.test', 'me', undefined, 'one'),
        callAuth('https://auth.test', 'logout', { refreshToken: 'one' }),
        callAuth('https://auth.test', 'logout', { refreshToken: 'one' }),
    ]);
    expect(network).toHaveBeenCalledTimes(5);
});

it('releases failed work so a later request can recover', async () => {
    const network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const results = await Promise.allSettled([callAuth('https://auth.test', 'me', undefined, 'retry'), callAuth('https://auth.test', 'me', undefined, 'retry')]);
    expect(results.every(result => result.status === 'rejected')).toBe(true);
    expect(network).toHaveBeenCalledTimes(1);
    network.mockResolvedValue(Response.json({ ok: true }));
    expect((await callAuth('https://auth.test', 'me', undefined, 'retry')).ok).toBe(true);
    expect(network).toHaveBeenCalledTimes(2);
});

it('preserves auth rate limits without marking the session expired', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ error: {} }, { status: 429, headers: { 'Retry-After': '25' } }));
    await expect(readServerSession('access_token=rate-limited')).rejects.toMatchObject({ status: 429, retryAfter: 25 });
    await expect(readServerSession('access_token=rate-limited')).rejects.toBeInstanceOf(AuthServiceError);
});

it('accepts seconds and HTTP dates for cooldowns and rejects invalid values', () => {
    const now = Date.parse('2026-11-28T00:00:00Z');
    expect(authRetryAfter('25', 60, now)).toBe(25);
    expect(authRetryAfter('Sat, 28 Nov 2026 00:00:30 GMT', 60, now)).toBe(30);
    expect(authRetryAfter('invalid', 60, now)).toBe(60);
    expect(authRetryAfter('9999999', 60, now)).toBe(3600);
});

it('forwards Retry-After from a failed refresh without clearing login cookies', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: { code: 'TOO_MANY_REQUESTS' } }, { status: 429, headers: { 'Retry-After': '17' } }));
    const response = await handleAuthRequest(new Request('https://web.test/api/bff/auth/refresh', {
        method: 'POST', headers: { Origin: 'https://web.test', Cookie: 'refresh_token=retry-later', 'X-CSRF-Token': csrfTokenFor({ refresh: 'retry-later' }) },
    }));
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('17');
    expect(response.headers.getSetCookie()).toEqual([]);
    expect((await response.json()).error.code).toBe('RATE_LIMITED');
});

it('restores protected pages and filters without allowing an external redirect', () => {
    expect(sessionReturnPath('/recruiter/payment-history?status=CREATED&page=2')).toBe('/recruiter/payment-history?status=CREATED&page=2');
    for (const value of [undefined, '//evil.test/recruiter', 'https://evil.test', '//[invalid', '/session-unavailable', '/recruiter/../../login', '/\\evil.test']) expect(sessionReturnPath(value)).toBe('/');
});
