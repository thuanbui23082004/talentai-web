import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { handleRecruiterInterviews } from '@/server/bff/recruiter/interview-service';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { mockRecruiterInterviews } from '@/mocks/fixtures/recruiter-interviews';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import { getInterviewWorkspaces } from '@/server/bff/recruiter/interview-mock';
import { recruiterCompany } from '@/mocks/fixtures/recruiter-company';

vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: vi.fn() }));
const base = 'http://gateway.test/api/v1'; const access = 'interview-test-access';
const item = mockRecruiterInterviews[0];
function request(suffix = '', method = 'GET', body?: unknown, csrf = csrfTokenFor({ access })) {
    return new Request('http://localhost/api/bff/recruiter/interviews' + suffix, { method, headers: { cookie: `access_token=${access}`, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json', 'Idempotency-Key': 'interview-test-key' }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
beforeEach(() => {
    getInterviewWorkspaces().clear();
    vi.mocked(readRequestIdentity).mockResolvedValue({ user: { ...mockRecruiterAccount, companyId: recruiterCompany.id }, userId: mockRecruiterAccount.id, access, csrf: csrfTokenFor({ access }) });
});
afterEach(() => vi.restoreAllMocks());
it('forwards one scoped read with bearer auth and the timezone without leaking tokens', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ items: [item], meta: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 } }));
    const response = await handleRecruiterInterviews(request('?from=2026-12-01&to=2026-12-31'), base);
    expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ items: [{ id: item.id }] });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('timezone=Asia%2FHo_Chi_Minh'), expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${access}` }), redirect: 'error' }));
    expect(response.headers.get('cache-control')).toContain('no-store');
});
it('rejects anonymous, wrong role, forged company scope and invalid dates before fetching', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    expect((await handleRecruiterInterviews(request('?companyId=other'), base)).status).toBe(422);
    expect((await handleRecruiterInterviews(request('?from=2026-12-31&to=2026-12-01'), base)).status).toBe(422);
    vi.mocked(readRequestIdentity).mockResolvedValue(null);
    expect((await handleRecruiterInterviews(request(), base)).status).toBe(401);
    vi.mocked(readRequestIdentity).mockResolvedValue({ user: { ...mockRecruiterAccount, role: 'candidate' }, userId: mockRecruiterAccount.id, access, csrf: '' });
    expect((await handleRecruiterInterviews(request(), base)).status).toBe(403); expect(fetch).not.toHaveBeenCalled();
});
it('requires CSRF and an observed version, and never retries a failed write', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network failure'));
    expect((await handleRecruiterInterviews(request('/' + item.id, 'PATCH', { version: 0, round: 'New' }, 'bad'), base)).status).toBe(403);
    expect((await handleRecruiterInterviews(request('/' + item.id, 'PATCH', { round: 'New' }), base)).status).toBe(422);
    expect((await handleRecruiterInterviews(request('/' + item.id, 'PATCH', { version: 0, round: 'New' }), base)).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(1);
});
it('passes the version and idempotency key, and accepts a direct DTO without an envelope', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ ...item, version: 1 }));
    const response = await handleRecruiterInterviews(request('/' + item.id + '/send-invitation', 'POST', { version: 0 }), base);
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledWith(base + '/recruiter/interviews/' + item.id + '/send-invitation', expect.objectContaining({ body: '{"version":0}', headers: expect.objectContaining({ 'Idempotency-Key': 'interview-test-key' }) }));
});
it('maps upstream conflicts and sanitizes private errors without falling back to mock', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: { code: 'INTERVIEW_TIME_CONFLICT', message: 'private SQL' } }, { status: 409 }));
    const response = await handleRecruiterInterviews(request('/' + item.id + '/cancel', 'POST', { version: 0, reason: 'Schedule change' }), base);
    expect(response.status).toBe(409); expect(await response.text()).not.toContain('private SQL');
});
it.each([
    { suffix: '/' + item.id, method: 'GET', body: undefined, payload: item, status: 200 },
    { suffix: '/' + item.id, method: 'PATCH', body: { version: 0, round: 'Reviewed round' }, payload: { ...item, version: 1 }, status: 200 },
    { suffix: '', method: 'POST', body: { applicationId: item.applicationId, startTime: item.startTime, endTime: item.endTime, mode: 'online', meetingUrl: 'https://meet.google.com/test' }, payload: item, status: 201 },
    { suffix: '/' + item.id + '/cancel', method: 'POST', body: { version: 0, reason: 'Plan changed' }, payload: { ...item, version: 1, status: 'cancelled' }, status: 200 },
    { suffix: '/' + item.id + '/result', method: 'PUT', body: { version: 0, result: 'passed', note: 'Internal only' }, payload: { ...item, version: 1, status: 'completed', result: 'passed', resultNote: 'Internal only' }, status: 200 },
    { suffix: '/' + item.id + '/history', method: 'GET', body: undefined, payload: { items: [{ id: '93000000-0000-4000-8000-000000000001', interviewId: item.id, actorId: mockRecruiterAccount.id, action: 'created', before: null, after: item, createdAt: item.createdAt }] }, status: 200 },
])('proxies $method $suffix with the contractual DTO and status', async ({ suffix, method, body, payload, status }) => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(payload, { status }));
    const response = await handleRecruiterInterviews(request(suffix, method, body), base);
    expect(response.status).toBe(status); expect(fetch).toHaveBeenCalledTimes(1);
});
it('mock deduplicates draft creation and rejects reusing a key for a changed request', async () => {
    const input = { applicationId: mockRecruiterInterviews[2].applicationId, startTime: '2027-01-15T02:00:00Z', endTime: '2027-01-15T03:00:00Z', mode: 'offline', location: 'Văn phòng mẫu', sendInvitation: false };
    const first = await handleRecruiterInterviews(request('', 'POST', input));
    expect(first.status).toBe(201); const saved = await first.json();
    const replay = await handleRecruiterInterviews(request('', 'POST', input));
    expect(await replay.json()).toEqual(saved);
    const changed = await handleRecruiterInterviews(request('', 'POST', { ...input, round: 'Changed request' })); expect(changed.status).toBe(409);
});
it('mock persists cancellation/history and rejects stale versions without changing applications', async () => {
    const response = await handleRecruiterInterviews(request('/' + item.id + '/cancel', 'POST', { version: 0, reason: 'Điều chỉnh kế hoạch' }));
    expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ status: 'cancelled', version: 1 });
    const stale = new Request(request('/' + item.id, 'PATCH', { version: 0, round: 'Stale' }), { headers: { cookie: `access_token=${access}`, 'X-CSRF-Token': csrfTokenFor({ access }), 'Content-Type': 'application/json' } });
    expect((await handleRecruiterInterviews(stale)).status).toBe(409);
    const history = await handleRecruiterInterviews(request('/' + item.id + '/history'));
    expect(await history.json()).toMatchObject({ items: [expect.objectContaining({ action: 'cancelled', before: { ...item }, after: expect.objectContaining({ status: 'cancelled' }) }), expect.anything()] });
});
