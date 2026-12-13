import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/generated/schema';
import { handleRecruiterInterviews } from '@/server/bff/recruiter/interview-service';
import { handleCandidateInterviews } from '@/server/bff/candidate/interview-service';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import * as store from '@/server/bff/interviews/mock-store';
import { candidateInterviewStores } from '@/server/bff/candidate/interview-mock';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { mockRecruiterInterviews } from '@/mocks/fixtures/recruiter-interviews';
import { recruiterCompany } from '@/mocks/fixtures/recruiter-company';

vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: vi.fn() }));
const seed = mockRecruiterInterviews[2];
const recruiter = { ...mockRecruiterAccount, companyId: recruiterCompany.id };
const candidate = { ...mockRecruiterAccount, id: seed.candidate!.id, fullName: seed.candidate!.fullName, role: 'candidate' as const };
const access = 'interview-lifecycle-test', csrf = csrfTokenFor({ access });
function identity(user: components['schemas']['User']) { vi.mocked(readRequestIdentity).mockResolvedValue({ user, userId: user.id, access, csrf }); }
async function call(role: 'candidate' | 'recruiter', suffix = '', method = 'GET', body?: unknown, key?: string) {
    identity(role === 'candidate' ? candidate : recruiter);
    const request = new Request(`http://localhost/api/bff/${role}/interviews${suffix}`, {
        method, headers: { cookie: `access_token=${access}`, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, ...(key ? { 'Idempotency-Key': key } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return role === 'candidate' ? handleCandidateInterviews(request) : handleRecruiterInterviews(request);
}
beforeEach(() => { store.getInterviewWorkspaces().clear(); candidateInterviewStores().clear(); });
afterEach(() => { vi.restoreAllMocks(); store.getInterviewWorkspaces().clear(); candidateInterviewStores().clear(); });

it('shares one owned appointment through draft, invite, response, reschedule and private result', async () => {
    const input = { applicationId: seed.applicationId, round: 'Vòng chuyên môn', startTime: '2026-12-20T02:00:00Z', endTime: '2026-12-20T03:00:00Z', mode: 'online', meetingUrl: 'https://meet.google.com/interview', sendInvitation: false };
    const draft = await call('recruiter', '', 'POST', input, 'create-lifecycle');
    expect(draft.status).toBe(201); const item = await draft.json(); const path = '/' + item.id;
    expect((await call('candidate', path)).status).toBe(404);
    expect(await (await call('recruiter', '', 'POST', input, 'create-lifecycle')).json()).toEqual(item);
    expect(await (await call('recruiter', path + '/send-invitation', 'POST', { version: 0 })).json()).toMatchObject({ invitationStatus: 'pending', invitationRevision: 1, version: 1 });
    expect(await (await call('candidate', '?applicationId=' + seed.applicationId)).json()).toMatchObject({ items: expect.arrayContaining([expect.objectContaining({ id: item.id })]) });
    expect(await (await call('candidate', path + '/respond', 'POST', { response: 'accepted', version: 1, invitationRevision: 1 })).json()).toMatchObject({ invitationStatus: 'accepted', version: 2 });
    expect(await (await call('recruiter', path)).json()).toMatchObject({ invitationStatus: 'accepted', version: 2 });
    expect(await (await call('recruiter', path, 'PATCH', { version: 2, startTime: '2026-12-21T02:00:00Z', endTime: '2026-12-21T03:00:00Z' })).json()).toMatchObject({ invitationStatus: 'pending', invitationRevision: 2, version: 3 });
    expect((await call('candidate', path + '/respond', 'POST', { response: 'accepted', version: 2, invitationRevision: 1 })).status).toBe(409);
    expect(await (await call('candidate', path + '/respond', 'POST', { response: 'declined', version: 3, invitationRevision: 2, reason: 'Cần thời gian khác' })).json()).toMatchObject({ invitationStatus: 'declined', version: 4 });
    expect((await call('recruiter', path + '/send-invitation', 'POST', { version: 4 })).status).toBe(409);
    const rescheduled = await (await call('recruiter', path, 'PATCH', { version: 4, startTime: '2026-12-21T04:00:00Z', endTime: '2026-12-21T05:00:00Z' })).json();
    expect(rescheduled).toMatchObject({ invitationStatus: 'pending', invitationRevision: 3, version: 5 }); expect(rescheduled).not.toHaveProperty('declineReason');
    expect((await call('candidate', path + '/respond', 'POST', { response: 'accepted', version: 5, invitationRevision: 3 })).status).toBe(200);
    expect((await call('recruiter', path + '/result', 'PUT', { version: 6, result: 'passed', note: 'Ghi chú riêng' })).status).toBe(409);
    vi.spyOn(store, 'mockInterviewNow').mockReturnValue('2026-12-22T03:00:00Z');
    expect(await (await call('recruiter', path + '/result', 'PUT', { version: 6, result: 'passed', note: 'Ghi chú riêng' })).json()).toMatchObject({ status: 'completed', version: 7, resultNote: 'Ghi chú riêng' });
    const publicResult = await (await call('candidate', path)).json();
    expect(publicResult).toMatchObject({ status: 'completed', version: 7, result: 'passed' }); expect(publicResult).not.toHaveProperty('resultNote');
    const history = await (await call('recruiter', path + '/history')).json();
    expect(history.items.filter((entry: { action: string }) => entry.action === 'responded')).toHaveLength(3);
    expect(history.items.some((entry: { actorId: string }) => entry.actorId === candidate.id)).toBe(true);
});

it('does not allow another candidate to read a linked invitation or respond after cancellation', async () => {
    const created = await (await call('recruiter', '', 'POST', { applicationId: seed.applicationId, startTime: '2026-12-23T02:00:00Z', endTime: '2026-12-23T03:00:00Z', mode: 'offline', location: 'Văn phòng', sendInvitation: true })).json();
    const path = '/' + created.id;
    identity({ ...candidate, id: '30000000-0000-4000-8000-000000000099' });
    expect((await handleCandidateInterviews(new Request('http://localhost/api/bff/candidate/interviews' + path))).status).toBe(404);
    expect((await call('recruiter', path + '/cancel', 'POST', { version: 0, reason: 'Thay đổi kế hoạch' })).status).toBe(200);
    expect(await (await call('candidate', path)).json()).toMatchObject({ status: 'cancelled', version: 1 });
    expect((await call('candidate', path + '/respond', 'POST', { version: 1, invitationRevision: 1, response: 'accepted' })).status).toBe(409);
});

it('detects overlaps and orders instants even when requests use different UTC offsets', async () => {
    const input = { applicationId: seed.applicationId, startTime: '2026-12-24T09:00:00+07:00', endTime: '2026-12-24T10:00:00+07:00', mode: 'offline', location: 'Văn phòng', sendInvitation: true };
    expect((await call('recruiter', '', 'POST', input)).status).toBe(201);
    expect((await call('recruiter', '', 'POST', { ...input, startTime: '2026-12-24T02:30:00Z', endTime: '2026-12-24T03:30:00Z' })).status).toBe(409);
    expect((await call('recruiter', '', 'POST', { ...input, startTime: '2026-12-24T04:00:00Z', endTime: '2026-12-24T05:00:00Z' })).status).toBe(201);
    for (const role of ['candidate', 'recruiter'] as const) {
        const list = await (await call(role, '?from=2026-12-24&to=2026-12-24')).json();
        expect(list.items.map((row: { startTime: string }) => row.startTime)).toEqual([input.startTime, '2026-12-24T04:00:00Z']);
    }
});

it('blocks a locked recruiter before any upstream request', async () => {
    identity({ ...recruiter, status: 'locked' });
    const fetch = vi.spyOn(globalThis, 'fetch');
    const response = await handleRecruiterInterviews(new Request('http://localhost/api/bff/recruiter/interviews'), 'http://gateway.test/api/v1');
    expect(response.status).toBe(401); expect(fetch).not.toHaveBeenCalled();
});
