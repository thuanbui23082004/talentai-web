import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';
import { mockRecruiterAccount } from '@/mocks/fixtures/recruiter-account';
import { handleRecruiterRequest } from '@/server/bff/recruiter/adapter';
import { handleMockRequest } from '@/server/bff/mock-adapter';
import { readRequestIdentity } from '@/server/bff/auth/session';

vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: vi.fn() }));

it('keeps recruiter counts, versions, public search and detail consistent throughout publication', async () => {
    vi.mocked(readRequestIdentity).mockResolvedValue({
        user: mockRecruiterAccount, userId: mockRecruiterAccount.id, access: 'test', csrf: 'test',
    });
    const base = 'http://localhost/api/bff/';
    const request = (path: string, method = 'GET', version?: number, body?: unknown) =>
        new NextRequest(base + path, { method, headers: {
            'X-CSRF-Token': 'test', ...(version !== undefined && { 'If-Match': String(version) }),
        }, body: JSON.stringify(body) });
    const recruiter = (path: string, method = 'GET', version?: number, body?: unknown) =>
        handleRecruiterRequest(request(path, method, version, body), path.split('?')[0]);
    const input = {
        title: 'Publication lifecycle', description: 'Example description', requirements: 'TypeScript',
        workplace: '11:03151', categoryId: 2, skillIds: [2], salaryCurrency: 'VND',
        isSalaryNegotiable: true, experienceLevel: 'EXPERT', jobType: 'FULL_TIME', workMode: 'HYBRID',
    };
    const created = await recruiter('recruiter/jobs', 'POST', undefined, input);
    expect(created.status).toBe(201);
    const { id } = await created.json();
    const path = 'recruiter/jobs/' + id;
    const check = async (status: string, version: number) => {
        const record = await (await recruiter(path)).json();
        expect(record.posting).toMatchObject({ status, version });
        const list = await (await recruiter('recruiter/jobs?status=' + status + '&pageSize=100')).json();
        expect(list.items).toContainEqual(expect.objectContaining({ id }));
        const counts = await (await recruiter('recruiter/jobs/counts')).json();
        expect(counts.byStatus[status]).toBe(list.meta.totalItems);
        const detail = await handleMockRequest(request('jobs/' + id));
        const search = await handleMockRequest(request('jobs?q=Publication&categoryId=2&workMode=HYBRID&experienceLevel=EXPERT&provinceCode=11'));
        const { items } = await search.json();
        const companyJobs = await handleMockRequest(request('companies/' + mockRecruiterAccount.companyId + '/jobs?pageSize=100'));
        expect((await companyJobs.json()).items.some((item: { id: string }) => item.id === id)).toBe(status === 'ACTIVE');
        if (status === 'ACTIVE') {
            expect(items).toMatchObject([{ id, skills: ['React'] }]);
            expect(await detail.json()).toMatchObject({ id, description: input.description, title: 'Publication edited' });
            expect(items[0]).not.toHaveProperty('posting');
        } else {
            expect(items).toEqual([]);
            expect(detail.status).toBe(404);
        }
    };
    await check('DRAFT', 0);
    expect((await recruiter(path, 'PUT', undefined, { ...input, title: 'Publication edited', version: 0 })).status).toBe(200);
    expect((await recruiter(path + '/publish', 'POST', 0)).status).toBe(409);
    expect((await recruiter(path + '/publish', 'POST', 1)).status).toBe(200);
    await check('ACTIVE', 2);
    expect((await recruiter(path + '/pause', 'POST', 2)).status).toBe(200);
    await check('PAUSED', 3);
    expect((await recruiter(path + '/reopen', 'POST', 3)).status).toBe(200);
    await check('ACTIVE', 4);
    expect((await recruiter(path + '/close', 'POST', 4)).status).toBe(200);
    await check('CLOSED', 5);
    expect((await recruiter(path + '/reopen', 'POST', 5)).status).toBe(409);
    expect((await recruiter(path, 'DELETE', 4)).status).toBe(409);
    expect((await recruiter(path, 'DELETE', 5)).status).toBe(204);
    expect((await recruiter(path)).status).toBe(404);
    expect((await handleMockRequest(request('jobs/' + id))).status).toBe(404);
}, 20_000);
