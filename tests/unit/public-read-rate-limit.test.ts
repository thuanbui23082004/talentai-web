import { afterEach, expect, it, vi } from 'vitest';
import { readPublicResource } from '@/server/bff/public/public-read';
import { handleJobService } from '@/server/bff/public/job-service';
import { handleCompanyService } from '@/server/bff/public/company-service';

afterEach(() => vi.restoreAllMocks());

it('coalesces simultaneous public reads and gives each caller a readable body', async () => {
    let resolve!: (response: Response) => void;
    const network = vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise<Response>(done => { resolve = done; }));
    const url = new URL('https://gateway.test/api/v1/job-categories');
    const first = readPublicResource(url, 300);
    const second = readPublicResource(url, 300);
    expect(network).toHaveBeenCalledTimes(1);
    resolve(Response.json({ data: [] }));
    const responses = await Promise.all([first, second]);
    expect(await Promise.all(responses.map(response => response.json()))).toEqual([{ data: [] }, { data: [] }]);
    expect(network.mock.calls[0][1]).toMatchObject({ cache: 'force-cache', next: { revalidate: 300 }, headers: { Accept: 'application/json' } });
});

it('keeps detail requests fresh and does not reuse a failed request', async () => {
    const network = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: 429 }));
    const url = new URL('https://gateway.test/api/v1/jobs/detail');
    expect((await readPublicResource(url)).status).toBe(429);
    expect((await readPublicResource(url)).status).toBe(429);
    expect(network).toHaveBeenCalledTimes(2);
    expect(network.mock.calls[0][1]).toMatchObject({ cache: 'no-store' });
});

it.each(['jobs', 'companies'])('preserves upstream 429 and Retry-After for public %s without retrying it', async resource => {
    const network = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ error: { code: 'TOO_MANY_REQUESTS' } }, { status: 429, headers: { 'Retry-After': '31' } }));
    const request = new Request(`https://web.test/api/bff/${resource}`);
    const response = resource === 'jobs'
        ? await handleJobService(request, 'https://gateway.test/api/v1')
        : await handleCompanyService(request, 'https://gateway.test/api/v1');
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('31');
    expect((await response.json()).error.code).toBe('RATE_LIMITED');
    // A company list starts with the two independent catalog lookups.
    expect(network).toHaveBeenCalledTimes(resource === 'jobs' ? 1 : 2);
});
