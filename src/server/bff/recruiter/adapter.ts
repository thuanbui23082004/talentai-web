import { readRequestIdentity } from '../auth/session';
import { recruiterJobFiltersSchema } from '@/lib/jobs/recruiter-filters';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { jobInputSchema } from '@/lib/api/job-schemas';
import { mockPostingJob } from './job-posting-mock';
import { getMockCompanies } from './mock-store';
import { matchesLocationName } from '@/features/jobs';
import { handleAccountCompany, getMockAccounts } from '@/server/bff/recruiter/account-company-handler';
import { recruiterIndustries, recruiterLocations } from '@/mocks/fixtures/recruiter-catalog';
import { getCatalogItems } from '@/server/bff/catalog-store';
import { createMockJob, getDeletedJobIds, getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';
import { handleJobManagement } from '@/server/bff/recruiter/job-management-handler';
import { handleRecruiterAnalysis } from '@/server/bff/recruiter/analysis-handler';
import { recruiterApplicationQuerySchema, recruiterApplicationSchema } from '@/lib/api/application-schemas';
import { getRecruiterApplicationStore } from '@/server/bff/recruiter/application-store';
import { selectRecruiterApplications } from '@/server/bff/recruiter/application-query';
import { createSyntheticCvPdf } from '@/server/bff/recruiter/cv-document';
import { handleCandidateDetailRequest } from '@/server/bff/recruiter/candidate-detail-handler';
import { handleInterviewManagement } from '@/server/bff/recruiter/interview-management-handler';
import { handleRecruiterStats } from '@/server/bff/recruiter/stats-handler';
import { countRecruiterJobs, recruiterPostingStatus } from './job-counts';
export function mockProblem(status: number, code: string) {
  return NextResponse.json({ error: { code, message: code, requestId: randomUUID() } }, { status });
}
export async function handleRecruiterRequest(request: NextRequest, path: string) {
  const scenario = request.headers.get('x-mock-scenario');
  const scenarios: Record<string, [number, string]> = { unauthorized: [401, 'UNAUTHENTICATED'], forbidden: [403, 'FORBIDDEN'], error: [500, 'INTERNAL_ERROR'], locked: [423, 'ACCOUNT_LOCKED'], conflict: [409, 'CONFLICT'] };
  if (scenario && scenarios[scenario]) return mockProblem(...scenarios[scenario]);
  await new Promise(resolve => setTimeout(resolve, scenario === 'slow' ? 1500 : 200));
  const store = getRecruiterMockStore();
  const authSession = await readRequestIdentity(request);
  const user = authSession?.user;
  if (!user || user.status !== 'active') return mockProblem(401, 'UNAUTHENTICATED');
  if (user.role !== 'recruiter') return mockProblem(403, 'FORBIDDEN');
  const session = store.workspaces.get(user.id) ?? { role: user.role, csrf: authSession.csrf, companyId: user.companyId ?? getMockAccounts().get(user.id)?.user.companyId, userId: user.id };
  // Only workspace data is cached here; identity/role/CSRF come from Java.
  session.role = user.role; session.csrf = authSession.csrf; session.userId = user.id;
  store.workspaces.set(user.id, session);
  if (request.method !== 'GET') {
    const origin = request.headers.get('origin');
    let validOrigin = true;
    try { if (origin) { const source = new URL(origin); validOrigin = source.host === (request.headers.get('host') ?? request.nextUrl.host) && source.protocol === request.nextUrl.protocol; } } catch { validOrigin = false; }
    if (!validOrigin || request.headers.get('sec-fetch-site') === 'cross-site' || request.headers.get('x-csrf-token') !== session.csrf) return mockProblem(403, 'CSRF_TOKEN_INVALID');
  }
  if (!getMockAccounts().has(user.id)) getMockAccounts().set(user.id, { user });
  if (path === 'recruiter/company/catalogs' && request.method === 'GET') {
    return NextResponse.json({ industries: recruiterIndustries.filter(item => item.isActive).map(({ id, name }) => ({ id, name })), locations: recruiterLocations.filter(item => item.isActive).map(({ id, name }) => ({ id, name })) });
  }
  const accountResponse = await handleAccountCompany(request, path, session);
  if (accountResponse) { user.companyId = session.companyId; return accountResponse; }
  const analysisResponse = await handleRecruiterAnalysis(request, path, session);
  if (analysisResponse) return analysisResponse;
  const statsResponse = handleRecruiterStats(request, path, session.companyId);
  if (statsResponse) return statsResponse;
  const jobResponse = await handleJobManagement(request, path, session.companyId);
  if (jobResponse) return jobResponse;
  const interviewResponse = await handleInterviewManagement(request, path, session.companyId);
  if (interviewResponse) return interviewResponse;
  const detailResponse = await handleCandidateDetailRequest(request, path, session.companyId);
  if (detailResponse) return detailResponse;
  if (path === 'recruiter/applications' && request.method === 'GET') {
    const params = request.nextUrl.searchParams;
    const optionalNumber = (name: string) => params.has(name) ? Number(params.get(name)) : undefined;
    const parsed = recruiterApplicationQuerySchema.safeParse({
      q: params.get('q') ?? undefined, jobId: params.get('jobId') ?? undefined, status: params.getAll('status'), skills: params.getAll('skills'),
      minExperienceYears: optionalNumber('minExperienceYears'), educationLevel: params.get('educationLevel') ?? undefined,
      city: params.get('city') ?? undefined, minMatchScore: optionalNumber('minMatchScore'), classification: params.get('classification') ?? undefined,
      sort: params.get('sort') ?? undefined, page: optionalNumber('page'), pageSize: optionalNumber('pageSize'),
    });
    if (!parsed.success) return mockProblem(422, 'VALIDATION_FAILED');
    const jobs = new Set(store.jobs.filter(job => job.company.id === session.companyId).map(job => job.id));
    const result = selectRecruiterApplications(scenario === 'empty' ? [] : getRecruiterApplicationStore(), parsed.data, jobs);
    return NextResponse.json({ ...result, items: result.items.map(item => recruiterApplicationSchema.parse(item)) });
  }
  const cvMatch = /^recruiter\/applications\/([\w-]+)\/cv$/.exec(path);
  if (cvMatch && request.method === 'GET') {
    const application = getRecruiterApplicationStore().find(item => item.id === cvMatch[1]);
    if (!application || !application.cvId || !store.jobs.some(job => job.id === application.jobId && job.company.id === session.companyId)) return mockProblem(404, 'NOT_FOUND');
    const disposition = request.nextUrl.searchParams.get('disposition') ?? 'attachment';
    if (disposition !== 'inline' && disposition !== 'attachment') return mockProblem(422, 'VALIDATION_FAILED');
    const file = createSyntheticCvPdf(application.candidate.fullName, application.candidate.headline ?? '', application.candidate.topSkills ?? []);
    return new NextResponse(file, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `${disposition}; filename="candidate-cv.pdf"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  const page = Math.max(1, Number(request.nextUrl.searchParams.get('page')) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get('pageSize')) || 20));
  function paged<T>(items: T[]) {
    const values = scenario === 'empty' ? [] : items;
    return NextResponse.json({ items: values.slice((page - 1) * pageSize, page * pageSize), meta: { page, pageSize, totalItems: values.length, totalPages: Math.ceil(values.length / pageSize) } });
  }
  if (request.method === 'GET' && path.startsWith('catalog/')) {
    const catalog = path.split('/')[1];
    const type = (['industries', 'locations', 'skills', 'positions'] as const).find(value => value === catalog);
    if (!type) return mockProblem(404, 'NOT_FOUND');
    const items = getCatalogItems(type);
    return paged(items.filter(item => item.isActive && matchesLocationName(item.name, request.nextUrl.searchParams.get('q') ?? '')));
  }
  if (path === 'recruiter/jobs' && request.method === 'POST') {
    if (!session.companyId) return mockProblem(409, 'COMPANY_REQUIRED');
    let body: unknown;
    try { body = await request.json(); } catch { return mockProblem(400, 'BAD_REQUEST'); }
    if (body && typeof body === 'object' && 'skillIds' in body) {
      const company = getMockCompanies().get(session.companyId);
      if (!company) return mockProblem(409, 'COMPANY_REQUIRED');
      try {
        const job = mockPostingJob(body, company);
        store.jobs.unshift(job);
        return NextResponse.json(job, { status: 201 });
      } catch (error) { if (error instanceof Response) return error; throw error; }
    }
    const result = jobInputSchema.safeParse(body);
    if (!result.success) return NextResponse.json({ error: { code: 'VALIDATION_FAILED', message: 'VALIDATION_FAILED', fieldErrors: result.error.issues.map(issue => ({ field: issue.path.join('.'), code: 'VALIDATION_FAILED', message: 'VALIDATION_FAILED' })), requestId: randomUUID() } }, { status: 422 });
    if (!recruiterIndustries.some(item => item.id === result.data.industryId)) return mockProblem(422, 'VALIDATION_FAILED');
    return NextResponse.json(createMockJob(result.data, session.companyId), { status: 201 });
  }
  if (path === 'recruiter/jobs/counts') {
    if (request.method !== 'GET') return mockProblem(405, 'BAD_REQUEST');
    if (request.nextUrl.search) return mockProblem(422, 'VALIDATION_FAILED');
    const jobs = store.jobs.filter(job => job.company.id === session.companyId && !getDeletedJobIds().has(job.id));
    return NextResponse.json(countRecruiterJobs(jobs), { headers: { 'Cache-Control': 'private, no-store' } });
  }
  if (path === 'recruiter/jobs' && request.method === 'GET') {
    const filters = recruiterJobFiltersSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!filters.success) return mockProblem(422, 'VALIDATION_FAILED');
    const values = store.jobs.filter(job => {
      const status = recruiterPostingStatus(job);
      return !getDeletedJobIds().has(job.id) && job.company.id === session.companyId && (!filters.data.status || status === filters.data.status);
    }).sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    return paged(values);
  }
  const match = /^recruiter\/jobs\/([^/]+)$/.exec(path);
  if (match && request.method === 'GET') {
    const job = store.jobs.find(item => item.id === match[1] && item.company.id === session.companyId && !getDeletedJobIds().has(item.id));
    return job ? NextResponse.json(job) : mockProblem(404, 'NOT_FOUND');
  }
  return mockProblem(404, 'NOT_FOUND');
}
