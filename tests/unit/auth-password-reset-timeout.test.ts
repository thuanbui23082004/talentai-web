import { afterEach, expect, it, vi } from 'vitest';
import { callAuth } from '@/server/bff/auth/backend';

afterEach(() => vi.restoreAllMocks());

it('accepts a password reset response when SMTP takes longer than five seconds', async () => {
    const network = vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        const abort = () => { clearTimeout(timer); reject(signal?.reason); };
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', abort);
            resolve(Response.json({ success: true, message: 'Request received' }));
        }, 5500);
        signal?.addEventListener('abort', abort, { once: true });
        if (signal?.aborted) abort();
    }));
    const response = await callAuth('https://auth.test/api/v1', 'forgot-password', { email: 'user@example.test' });
    expect(response.ok).toBe(true);
    expect(network).toHaveBeenCalledTimes(1);
}, 10000);
