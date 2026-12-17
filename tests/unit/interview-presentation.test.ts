import { afterEach, expect, it, vi } from 'vitest';
import { interviewCardContent } from '@/features/interviews/schedule-presentation';
import { readInterviewIdentities } from '@/features/interviews/services/interview-identities';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ apiClient: { GET: get } }));
afterEach(() => vi.resetAllMocks());

it('presents the job and company to candidates, preserving recruiter identities', () => {
    const item = mockRecruiterInterviews[0];
    const company = { name: 'TalentAI Company', avatarUrl: '/company-logo.svg', jobTitle: 'Frontend Developer' };
    expect(interviewCardContent({ ...item, company: undefined, jobTitle: undefined }, 'candidate', company)).toEqual({ title: 'Frontend Developer', subtitle: 'TalentAI Company', avatarName: 'TalentAI Company', avatarUrl: '/company-logo.svg' });
    expect(interviewCardContent(item, 'recruiter', { name: item.candidate!.fullName, avatarUrl: '/candidate.png' })).toMatchObject({ title: item.candidate!.fullName, subtitle: item.jobTitle, avatarUrl: '/candidate.png' });
    expect(interviewCardContent({ ...item, jobTitle: undefined, company: undefined }, 'candidate')).toMatchObject({ title: 'Vị trí tuyển dụng', subtitle: 'Doanh nghiệp tuyển dụng', avatarName: 'Doanh nghiệp tuyển dụng' });
});

it('resolves company logos from the candidate tracking collection, not candidate avatars', async () => {
    const controller = new AbortController();
    get.mockResolvedValue({ data: { items: [{ id: 'application-1', companyName: 'TalentAI Company', companyLogoUrl: '/company-logo.svg', jobTitle: 'Frontend Developer' }], meta: { totalPages: 1 } } });
    expect(await readInterviewIdentities('candidate', controller.signal)).toEqual({ 'application-1': { name: 'TalentAI Company', avatarUrl: '/company-logo.svg', jobTitle: 'Frontend Developer' } });
    expect(get).toHaveBeenCalledExactlyOnceWith('/candidate/application-tracking', { params: { query: { page: 1, pageSize: 100 } }, signal: controller.signal });
});

it('reads tracking pages once and keeps identities separate for different jobs', async () => {
    get.mockImplementation((_path: string, options: { params: { query: { page: number } } }) => Promise.resolve({ data: { items: [{ id: `application-${options.params.query.page}`, companyName: `Company ${options.params.query.page}`, companyLogoUrl: `/logo-${options.params.query.page}.svg` }], meta: { totalPages: 3 } } }));
    const identities = await readInterviewIdentities('candidate');
    expect(Object.keys(identities)).toHaveLength(3);
    expect(identities['application-3']).toMatchObject({ name: 'Company 3', avatarUrl: '/logo-3.svg' });
    expect(get).toHaveBeenCalledTimes(3);
});
