import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { handleRecruiterRequest } from '@/server/bff/recruiter/adapter';
import { getDeletedJobIds, getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { mockJobs } from '@/mocks/fixtures/recruiter-jobs';
import { mockRecruiterJobCounts } from '@/mocks/fixtures/recruiter-job-counts';
import example from '../../contracts/examples/recruiter-job-counts.json';
import { recruiterJobCountsSchema } from '@/lib/api/job-schemas';
import type { components } from '@/lib/api/generated/schema';
import { QueryClient } from '@tanstack/react-query';
import { recruiterJobKeys } from '@/features/jobs/query-keys';

vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: vi.fn() }));
beforeEach(() => {
    const store = getRecruiterMockStore();
    store.jobs = structuredClone(mockJobs);
    store.workspaces.clear();
    getDeletedJobIds().clear();
    vi.mocked(readRequestIdentity).mockResolvedValue({ user: mockRecruiterAccount, userId: mockRecruiterAccount.id, access: 'counts-test', csrf: 'csrf' });
});
afterEach(() => vi.clearAllMocks());
const read = () => handleRecruiterRequest(new NextRequest('http://localhost/api/bff/recruiter/jobs/counts'), 'recruiter/jobs/counts');

it('keeps the typed example aligned with the complete counts contract', () => {
    expect(recruiterJobCountsSchema.parse(mockRecruiterJobCounts)).toEqual(example);
    expect(recruiterJobCountsSchema.safeParse({ total: 0, byStatus: { ACTIVE: 0 } }).success).toBe(false);
});

it('counts only owned, non-deleted jobs and reflects subsequent job changes', async () => {
    const store = getRecruiterMockStore();
    const owned: components['schemas']['RecruiterJob'] = { ...structuredClone(mockJobs[0]), posting: undefined, status: 'open', company: { id: mockRecruiterAccount.companyId!, name: 'Owned company' } };
    store.jobs = [owned, { ...owned, id: '00000000-0000-4000-8000-000000009991', company: { id: '00000000-0000-4000-8000-000000009990', name: 'Other company' } }, { ...owned, id: '00000000-0000-4000-8000-000000009992' }];
    getDeletedJobIds().add(store.jobs[2].id);
    expect(await (await read()).json()).toEqual({ total: 1, byStatus: { DRAFT: 0, PENDING_REVIEW: 0, REJECTED: 0, HIDDEN: 0, ACTIVE: 1, PAUSED: 0, CLOSED: 0, EXPIRED: 0 } });
    owned.status = 'paused';
    expect((await (await read()).json()).byStatus).toMatchObject({ ACTIVE: 0, PAUSED: 1 });
});

it('returns genuine zero counts for an empty workspace and blocks unauthenticated callers', async () => {
    getRecruiterMockStore().jobs = [];
    expect((await (await read()).json()).total).toBe(0);
    vi.mocked(readRequestIdentity).mockResolvedValue(null);
    expect((await read()).status).toBe(401);
});

it('invalidates counts with the existing job mutation list prefix and isolates account keys', async () => {
    const client = new QueryClient();
    client.setQueryData(recruiterJobKeys.counts('one'), mockRecruiterJobCounts);
    expect(client.getQueryData(recruiterJobKeys.counts('two'))).toBeUndefined();
    await client.invalidateQueries({ queryKey: recruiterJobKeys.lists() });
    expect(client.getQueryState(recruiterJobKeys.counts('one'))?.isInvalidated).toBe(true);
    client.clear();
});
