import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleHotJob } from '@/server/bff/recruiter/hot-job-service';
import { hotJobOperationSchema } from '@/lib/api/hot-job-schemas';
import example from '../../contracts/examples/hot-job-operation.json';

vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: vi.fn(async () => ({ userId: 'recruiter', access: 'private-access', user: { role: 'recruiter' } })) }));
vi.mock('@/server/bff/auth/cookies', () => ({ hasValidCsrf: (request: Request) => request.headers.get('X-CSRF-Token') === 'valid', isTrustedOrigin: () => true }));
const url = `http://localhost/api/bff/recruiter/jobs/${example.jobId}/hot`;
const key = '123e4567-e89b-42d3-a456-426614174002';
const request = (method = 'GET', headers = {}) => new Request(url, { method, headers });
afterEach(() => vi.restoreAllMocks());

describe('hot job backend boundary', () => {
  it('forwards one POST with the same idempotency key and preserves PENDING/202', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(example, { status: 202 }));
    const response = await handleHotJob(request('POST', { 'Idempotency-Key': key, 'X-CSRF-Token': 'valid' }), example.jobId, 'http://backend/api/v1');
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual(example);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(`http://backend/api/v1/recruiter/jobs/${example.jobId}/hot`, expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ 'Idempotency-Key': key, Authorization: 'Bearer private-access' }) }));
  });
  it('does not send writes without CSRF or a valid key', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    expect((await handleHotJob(request('POST'), example.jobId, 'http://backend')).status).toBe(403);
    expect((await handleHotJob(request('POST', { 'X-CSRF-Token': 'valid' }), example.jobId, 'http://backend')).status).toBe(422);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not replay an uncertain write or claim it succeeded', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('timeout'));
    expect((await handleHotJob(request('POST', { 'Idempotency-Key': key, 'X-CSRF-Token': 'valid' }), example.jobId, 'http://backend')).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('preserves terminal quota denial and rejects responses for another job', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ ...example, status: 'REJECTED', errorCode: 'HOT_POST_QUOTA_EXCEEDED' }));
    const response = await handleHotJob(request(), example.jobId, 'http://backend');
    expect(await response.json()).toMatchObject({ status: 'REJECTED', errorCode: 'HOT_POST_QUOTA_EXCEEDED' });
    fetch.mockResolvedValue(Response.json({ ...example, jobId: key }));
    expect((await handleHotJob(request(), example.jobId, 'http://backend')).status).toBe(503);
  });
  it('validates operation states', () => {
    expect(hotJobOperationSchema.safeParse({ ...example, status: 'SUCCESS' }).success).toBe(false);
    expect(hotJobOperationSchema.safeParse(example).success).toBe(true);
  });
});
