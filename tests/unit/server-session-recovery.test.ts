import { afterEach, expect, it, vi } from 'vitest';
import { getSession } from '@/lib/auth/session';
import { readServerSession } from '@/server/bff/auth/session';
import { AuthServiceError } from '@/server/bff/auth/service-error';

vi.mock('next/headers', () => ({
    cookies: async () => ({ get: () => ({ value: 'test-cookie' }) }),
    headers: async () => new Headers({ 'x-talentai-return-path': '/recruiter/jobs?status=ACTIVE&page=2' }),
}));
vi.mock('next/navigation', () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock('@/server/bff/auth/session', () => ({ readServerSession: vi.fn() }));
afterEach(() => vi.resetAllMocks());

it.each([429, 503] as const)('handles an auth %s during Server Component rendering without exposing a raw render error', async status => {
    vi.mocked(readServerSession).mockRejectedValue(new AuthServiceError(status, 27));
    await expect(getSession()).rejects.toThrow(`redirect:/session-unavailable?next=%2Frecruiter%2Fjobs%3Fstatus%3DACTIVE%26page%3D2&reason=${status === 429 ? 'rate-limited' : 'unavailable'}&retryAfter=27`);
});

it('does not turn an unauthenticated response into an outage', async () => {
    vi.mocked(readServerSession).mockResolvedValue(null);
    await expect(getSession()).resolves.toBeNull();
});
