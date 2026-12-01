import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getMedia } from '@/app/api/mock-media/[assetId]/route';
import { mockProfileRequest, resetMockProfile } from '@/server/bff/candidate/mock-profile';
import { getMockAccounts, getMockMedia } from '@/server/bff/recruiter/account-company-handler';
import { getRecruiterApplicationStore } from '@/server/bff/recruiter/application-store';
import { getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';
import { mockJobApplicationDetail } from '@/server/bff/recruiter/mock-job-applicants';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { settingsPngBase64 } from '@/mocks/fixtures/settings-files';
import { issueSession, resetMockAuth } from '../support/auth-fixtures';

beforeEach(() => { vi.stubEnv('DATA_MODE', 'mock'); vi.stubEnv('PROFILE_DATA_MODE', 'mock'); resetMockAuth(); resetMockProfile(); getMockMedia().clear(); getMockAccounts().clear(); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); resetMockProfile(); });

async function setup() {
    const application = getRecruiterApplicationStore().find(item => item.cvId)!;
    const store = getRecruiterMockStore();
    const job = store.jobs.find(item => item.id === application.jobId)!;
    const recruiter = { ...mockRecruiterAccount, companyId: job.company.id };
    const owner = { id: application.candidate.id, email: 'candidate@example.test', fullName: application.candidate.fullName, role: 'candidate' as const, status: 'active' as const };
    const recruiterSession = issueSession(recruiter);
    const candidateSession = issueSession(owner);
    getMockAccounts().set(recruiter.id, { user: recruiter });
    store.workspaces.set(recruiter.id, { userId: recruiter.id, companyId: job.company.id, role: 'recruiter', csrf: recruiterSession.csrf });
    const upload = async () => (await mockProfileRequest(owner.id, 'avatar', undefined, 'POST', new File([Buffer.from(settingsPngBase64, 'base64')], 'avatar.png', { type: 'image/png' }), null, owner)).json();
    const read = (url: string, access = recruiterSession.access) => getMedia(new NextRequest('http://localhost' + url, { headers: { cookie: 'access_token=' + access } }), { params: Promise.resolve({ assetId: url.split('/').at(-1)! }) });
    return { application, store, recruiter, owner, candidateSession, upload, read };
}

it('shows the latest uploaded avatar in the owned application and permits its image', async () => {
    const state = await setup();
    const first = await state.upload();
    const second = await state.upload();
    const detail = await (await mockJobApplicationDetail(state.recruiter, state.application.id, 'detail')).json();
    expect(detail.avatarUrl).toBe(second.avatarUrl);
    expect((await state.read(second.avatarUrl)).status).toBe(200);
    expect((await state.read(second.avatarUrl, state.candidateSession.access)).status).toBe(200);
    expect((await state.read(first.avatarUrl)).status).toBe(404);
    await mockProfileRequest(state.owner.id, 'avatar', undefined, 'DELETE', undefined, null, state.owner);
    expect((await (await mockJobApplicationDetail(state.recruiter, state.application.id, 'detail')).json()).avatarUrl).toBeUndefined();
});

it('keeps candidate private files and unrelated companies inaccessible', async () => {
    const state = await setup();
    const profile = await state.upload();
    getMockMedia().set('private-document', { ownerId: state.owner.id, ownerRole: 'candidate', bytes: new Uint8Array([1, 2]), type: 'application/pdf' });
    expect((await state.read('/api/mock-media/private-document')).status).toBe(404);
    state.store.workspaces.get(state.recruiter.id)!.companyId = 'e110bc29-386a-49e8-8f0d-c6c427505099';
    expect((await state.read(profile.avatarUrl)).status).toBe(404);
});
