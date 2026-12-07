import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { handleRecruiterDashboard } from '@/server/bff/recruiter/dashboard-service';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { dashboardSummarySchema, dashboardTrendsSchema, dashboardPeriods } from '@/lib/api/recruiter-dashboard-schemas';

vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: vi.fn() }));
const request = (path = 'summary', method = 'GET') => new Request(`http://localhost/api/bff/recruiter/dashboard/${path}`, { method });
const summary = { totalApplications: 10, reviewing: 2, hired: 3, rejected: 1 };
const trends = { period: '6m', interval: 'month', timezone: 'Asia/Ho_Chi_Minh', from: '2026-06-30T17:00:00Z', to: '2026-12-07T05:00:00Z', totalApplications: 4, buckets: [{ date: '2026-07-01', count: 4 }] };
beforeEach(() => vi.mocked(readRequestIdentity).mockResolvedValue({ user: mockRecruiterAccount, userId: mockRecruiterAccount.id, access: 'dashboard-test', csrf: 'test' }));
afterEach(() => vi.restoreAllMocks());

it('forwards only bearer auth to the fixed upstream and strips the envelope', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true, data: summary }));
    const response = await handleRecruiterDashboard(request(), 'http://gateway.test/api/v1');
    expect(await response.json()).toEqual(summary);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(fetch).toHaveBeenCalledWith('http://gateway.test/api/v1/recruiter/dashboard/summary', expect.objectContaining({ headers: { Accept: 'application/json', Authorization: 'Bearer dashboard-test' }, redirect: 'error' }));
});
it('forwards the selected period without accepting caller-controlled company scope', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true, data: trends }));
    expect((await handleRecruiterDashboard(request('application-trends?period=6m'), 'http://gateway.test/api/v1')).status).toBe(200);
    expect(String(fetch.mock.calls[0][0]).endsWith('application-trends?period=6m')).toBe(true);
    for (const path of ['summary?companyId=other', 'application-trends?period=7m', 'application-trends?from=2026-01-01']) {
        expect((await handleRecruiterDashboard(request(path), 'http://gateway.test/api/v1')).status).toBe(422);
    }
    expect(fetch).toHaveBeenCalledTimes(1);
});
it('requires a recruiter identity before reading any upstream data', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    vi.mocked(readRequestIdentity).mockResolvedValue(null);
    expect((await handleRecruiterDashboard(request(), 'http://gateway.test')).status).toBe(401);
    vi.mocked(readRequestIdentity).mockResolvedValue({ user: { ...mockRecruiterAccount, role: 'candidate' }, userId: mockRecruiterAccount.id, access: 'test', csrf: '' });
    expect((await handleRecruiterDashboard(request(), 'http://gateway.test')).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
    expect((await handleRecruiterDashboard(request('summary', 'POST'))).status).toBe(405);
});
it.each([401, 403, 404, 400, 503])('maps upstream %s without exposing private errors or using mock', async status => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: { message: 'private upstream secret' } }, { status }));
    const response = await handleRecruiterDashboard(request(), 'http://gateway.test');
    expect(response.status).toBe(status === 400 ? 422 : status);
    expect(await response.text()).not.toContain('private upstream secret');
});
it('rejects invalid, mismatched or incomplete snapshots instead of inventing zero values', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    for (const data of [{}, { ...trends, period: '3m' }, { ...trends, totalApplications: 7 }]) {
        fetch.mockResolvedValue(Response.json({ success: true, data }));
        expect((await handleRecruiterDashboard(request('application-trends?period=6m'), 'http://gateway.test')).status).toBe(503);
    }
    expect(dashboardSummarySchema.safeParse({ ...summary, reviewing: 11 }).success).toBe(false);
});
it('mock summaries and every supported period satisfy the same response contract', async () => {
    expect(dashboardSummarySchema.safeParse(await (await handleRecruiterDashboard(request())).json()).success).toBe(true);
    for (const period of dashboardPeriods) {
        expect(dashboardTrendsSchema.safeParse(await (await handleRecruiterDashboard(request(`application-trends?period=${period}`))).json()).success).toBe(true);
    }
});
