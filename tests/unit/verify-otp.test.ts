import { afterEach, expect, it, vi } from 'vitest';
import { handleAuthRequest } from '@/server/bff/auth/handler';
import { createSessionFetch } from '@/lib/api/session-fetch';

const backend = 'https://auth.test/api/v1';
function request(path = '/verify-otp', body: unknown = { token: '123456' }, origin = 'https://web.test') {
    return new Request(`https://web.test/api/bff/auth${path}`, {
        method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
}
afterEach(() => vi.restoreAllMocks());

it('verifies anonymously through Java without exposing OTP, issuing cookies or resetting the password', async () => {
    const network = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true, message: 'private diagnostic' }));
    const response = await handleAuthRequest(request(), backend);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: 'Mã OTP hợp lệ.' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(network).toHaveBeenCalledTimes(1);
    expect(network.mock.calls[0][0]).toBe(`${backend}/auth/verify-otp`);
    expect(JSON.parse(String(network.mock.calls[0][1]?.body))).toEqual({ token: '123456' });
    expect(new Headers(network.mock.calls[0][1]?.headers).has('Authorization')).toBe(false);
});

it.each(['', '1234', '1234567', 'abcdef'])('rejects malformed code %s before contacting Java', async token => {
    const network = vi.spyOn(globalThis, 'fetch');
    expect((await handleAuthRequest(request('/verify-otp', { token }), backend)).status).toBe(422);
    expect(network).not.toHaveBeenCalled();
});

it('rejects foreign origins before verifying', async () => {
    const network = vi.spyOn(globalThis, 'fetch');
    expect((await handleAuthRequest(request('/verify-otp', { token: '123456' }, 'https://foreign.test'), backend)).status).toBe(403);
    expect(network).not.toHaveBeenCalled();
});

it('preserves invalid/expired OTP and rate-limit responses without clearing existing cookies', async () => {
    const network = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ error: { code: 'PASSWORD_RESET_TOKEN_INVALID', message: 'private diagnostic' } }, { status: 400 }));
    const invalid = await handleAuthRequest(request(), backend);
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error.code).toBe('INVALID_RESET_TOKEN');
    expect(invalid.headers.getSetCookie()).toEqual([]);
    network.mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '42' } }));
    const limited = await handleAuthRequest(request(), backend);
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('42');
    expect(network).toHaveBeenCalledTimes(2);
});

it('does not treat invalid upstream verification JSON as success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: false, message: 'invalid' }));
    expect((await handleAuthRequest(request(), backend)).status).toBe(503);
});

it('clears browser auth cookies only after a successful password reset', async () => {
    const body = { token: '123456', newPassword: 'Password123!', confirmPassword: 'Password123!' };
    const network = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ success: true, message: 'ok' }));
    const response = await handleAuthRequest(request('/reset-password', body), backend);
    expect(response.status).toBe(200);
    for (const name of ['access_token', 'refresh_token'])
        expect(response.headers.getSetCookie().some(cookie => cookie.startsWith(`${name}=`) && cookie.includes('Max-Age=0'))).toBe(true);
    network.mockResolvedValueOnce(Response.json({ error: { code: 'PASSWORD_RESET_TOKEN_INVALID' } }, { status: 400 }));
    const expired = await handleAuthRequest(request('/reset-password', body), backend);
    expect(expired.headers.getSetCookie()).toEqual([]);
});

it('sends anonymous verification once without /me, refresh or CSRF preflights', async () => {
    const network = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ message: 'ok' }));
    const session = createSessionFetch({ baseUrl: 'https://web.test/api/bff', fetch: network });
    await session.fetch(request());
    expect(network).toHaveBeenCalledTimes(1);
    expect((network.mock.calls[0][0] as Request).url).toBe('https://web.test/api/bff/auth/verify-otp');
});
