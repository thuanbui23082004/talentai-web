import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleCandidateInterviews } from '@/server/bff/candidate/interview-service';
import { candidateInterviewStores } from '@/server/bff/candidate/interview-mock';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { mockCandidateInterviews } from '@/mocks/fixtures/candidate-interviews';
import { canRespondToInterview, candidateCalendarReturnPath, candidateInterviewError, candidateInterviewMatches, interviewCalendarFile } from '@/features/interviews/candidate-scheduling';
import { candidateInterviewSchema } from '@/lib/api/candidate-interview-schemas';
import { candidateNotificationDestination } from '@/features/notifications/destination';
import { ApiError } from '@/lib/api';

vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: vi.fn() }));
const access = 'candidate-interview-unit-access', csrf = csrfTokenFor({ access });
const user = { ...mockRecruiterAccount, id: '30000000-0000-4000-8000-000000000011', role: 'candidate' as const };
const item = mockCandidateInterviews[0]; const base = 'http://gateway.test/api/v1';
const input = { response: 'accepted', version: item.version, invitationRevision: item.invitationRevision };
function request(suffix = '', body?: unknown, headers: Record<string, string> = {}) { return new Request('http://localhost/api/bff/candidate/interviews' + suffix, { method: body ? 'POST' : 'GET', headers: { cookie: `access_token=${access}`, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
beforeEach(() => { candidateInterviewStores().clear(); vi.mocked(readRequestIdentity).mockResolvedValue({ user, userId: user.id, access, csrf }); });
afterEach(() => { vi.restoreAllMocks(); candidateInterviewStores().clear(); });

describe('candidate interview API boundary', () => {
    it('forwards scoped filters and strips internal notes and unknown fields from every response', async () => {
        const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ items: [{ ...item, resultNote: 'private recruiter note', accessToken: 'private token' }], meta: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 } }));
        const response = await handleCandidateInterviews(request('?applicationId=' + item.applicationId + '&from=2026-12-01'), base);
        expect(response.status).toBe(200); const json = await response.json();
        expect(json.items[0]).not.toHaveProperty('resultNote'); expect(JSON.stringify(json)).not.toContain('private');
        expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/candidate/interviews?'), expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${access}` }), cache: 'no-store', redirect: 'error' }));
        expect(response.headers.get('cache-control')).toContain('no-store');
    });
    it('does not expose drafts even if an upstream includes one', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ ...item, invitationStatus: 'draft', resultNote: 'private' }));
        expect((await handleCandidateInterviews(request('/' + item.id), base)).status).toBe(404);
        expect(candidateInterviewSchema.parse({ ...item, resultNote: 'private' })).not.toHaveProperty('resultNote');
    });
    it('rejects anonymous and non-candidate sessions, unsupported scope and invalid filters', async () => {
        const fetch = vi.spyOn(globalThis, 'fetch');
        for (const suffix of ['?candidateId=another', '?from=2026-12-31&to=2026-12-01', '?timezone=invalid', '?pageSize=101']) expect((await handleCandidateInterviews(request(suffix), base)).status).toBe(422);
        expect((await handleCandidateInterviews(request('/not-an-id'), base)).status).toBe(404);
        vi.mocked(readRequestIdentity).mockResolvedValue(null); expect((await handleCandidateInterviews(request(), base)).status).toBe(401);
        vi.mocked(readRequestIdentity).mockResolvedValue({ user: mockRecruiterAccount, userId: mockRecruiterAccount.id, access, csrf }); expect((await handleCandidateInterviews(request(), base)).status).toBe(403); expect(fetch).not.toHaveBeenCalled();
    });
    it('requires CSRF and both versions and never automatically retries a failed response', async () => {
        const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network failure'));
        const path = '/' + item.id + '/respond';
        expect((await handleCandidateInterviews(request(path, input, { 'X-CSRF-Token': 'bad' }), base)).status).toBe(403);
        expect((await handleCandidateInterviews(request(path, input, { origin: 'https://evil.test' }), base)).status).toBe(403);
        expect((await handleCandidateInterviews(request(path, { response: 'accepted' }), base)).status).toBe(422);
        expect((await handleCandidateInterviews(request(path, { ...input, reason: 'x'.repeat(501) }), base)).status).toBe(422);
        expect((await handleCandidateInterviews(request(path, input), base)).status).toBe(503); expect(fetch).toHaveBeenCalledTimes(1);
    });
    it('forwards the reviewed versions and idempotency key and sanitizes conflicts', async () => {
        const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ ...item, invitationStatus: 'accepted', version: 1 })).mockResolvedValueOnce(Response.json({ error: { code: 'STALE_INVITATION', message: 'private SQL' } }, { status: 409 }));
        const response = await handleCandidateInterviews(request('/' + item.id + '/respond', input, { 'Idempotency-Key': 'candidate-unit-key' }), base);
        expect(response.status).toBe(200); expect(fetch).toHaveBeenCalledWith(base + '/candidate/interviews/' + item.id + '/respond', expect.objectContaining({ headers: expect.objectContaining({ 'Idempotency-Key': 'candidate-unit-key' }) }));
        expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual(input);
        const conflict = await handleCandidateInterviews(request('/' + item.id + '/respond', input), base); expect(conflict.status).toBe(409); expect(await conflict.json()).toEqual({ error: { code: 'STALE_INVITATION', message: expect.not.stringContaining('private') } });
    });
    it('mock persists responses, replays identical keys and isolates another account', async () => {
        const path = '/' + item.id + '/respond'; const headers = { 'Idempotency-Key': 'candidate-replay-key' };
        const first = await handleCandidateInterviews(request(path, input, headers)); const saved = await first.json(); expect(saved).toMatchObject({ invitationStatus: 'accepted', version: 1 });
        expect(await (await handleCandidateInterviews(request(path, input, headers))).json()).toEqual(saved);
        expect((await handleCandidateInterviews(request(path, { ...input, response: 'declined' }, headers))).status).toBe(409);
        expect((await handleCandidateInterviews(request(path, input))).status).toBe(409);
        vi.mocked(readRequestIdentity).mockResolvedValue({ user: { ...user, id: '30000000-0000-4000-8000-000000000099' }, userId: '30000000-0000-4000-8000-000000000099', access, csrf });
        expect(await (await handleCandidateInterviews(request('/' + item.id))).json()).toMatchObject({ invitationStatus: 'pending', version: 0 });
    });
    it('mock filters all pages in the requested timezone and rejects stale invitation revisions', async () => {
        const first = await (await handleCandidateInterviews(request('?pageSize=1&from=2026-12-14&to=2026-12-18'))).json(); expect(first.meta.totalItems).toBe(5); expect(first.items).toHaveLength(1);
        const second = await (await handleCandidateInterviews(request('?pageSize=1&page=2&from=2026-12-14&to=2026-12-18'))).json(); expect(second.items[0].id).not.toBe(first.items[0].id);
        expect((await handleCandidateInterviews(request('/' + item.id + '/respond', { ...input, invitationRevision: 2 }))).status).toBe(409);
    });
});

describe('candidate interview presentation rules', () => {
    it('only offers responses to sent, pending, scheduled interviews that have not ended', () => {
        const now = Date.parse('2026-12-13T03:00:00Z'); expect(canRespondToInterview(item, now)).toBe(true);
        for (const changed of [{ ...item, status: 'cancelled' as const }, { ...item, invitationStatus: 'accepted' as const }, { ...item, invitationStatus: 'draft' as const }, { ...item, endTime: '2026-12-12T03:00:00Z' }]) expect(canRespondToInterview(changed, now)).toBe(false);
        expect(candidateInterviewMatches(item, { applicationId: item.applicationId, invitationStatus: 'accepted' })).toBe(false);
        expect(candidateInterviewMatches(item, { from: '2026-12-14', to: '2026-12-14', timezone: 'Asia/Ho_Chi_Minh' })).toBe(true);
    });
    it('exports exact UTC appointment times, escaped content, CRLF and 75-byte folded lines', () => {
        const ics = interviewCalendarFile({ ...item, message: 'Xin chào, ứng viên;\n' + 'Phỏng vấn '.repeat(30) });
        expect(ics).toContain('DTSTART:20261214T020000Z\r\nDTEND:20261214T030000Z'); expect(ics).toContain('Xin chào\\, ứng viên\\;\\n');
        expect(ics).not.toContain('resultNote'); expect(ics).toContain('\r\n ');
        for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    });
    it('keeps safe calendar return state and maps interview notifications to a scoped page', () => {
        expect(candidateCalendarReturnPath('/candidate/interviews?date=2026-12-14&view=week&q=React')).toContain('view=week');
        expect(candidateCalendarReturnPath('https://evil.test/candidate/interviews')).toBe('/candidate/interviews');
        expect(candidateCalendarReturnPath('/candidate/interviews?from=2026-12-14&to=2026-12-15&unknown=value')).toBe('/candidate/interviews?from=2026-12-14&to=2026-12-15');
        const notification = { id: item.id, title: 'Lời mời', type: 'interview_invited' as const, isRead: false, createdAt: item.startTime, data: { interviewId: item.id } };
        expect(candidateNotificationDestination(notification)).toBe('/candidate/interviews/' + item.id);
        expect(candidateNotificationDestination({ ...notification, data: { interviewId: 'javascript:alert(1)' } })).toBe('/candidate/interviews');
        expect(candidateInterviewError(new ApiError('private SQL', 409, 'STALE_INVITATION'))).toContain('vừa cập nhật lịch');
    });
});
