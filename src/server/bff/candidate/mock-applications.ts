import { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';
import { createMockApplications } from '@/mocks/fixtures/applications';
import { mockJobs } from '@/mocks/fixtures/jobs';
import { readRequestIdentity } from '../auth/session';
import { apiError } from '../responses';
import { getSubmittedMockApplications } from './mock-application-submission';
import { candidateInterviewStores } from './interview-mock';
import { handleCandidateInterviews, isCandidateInterviewRequest } from './interview-service';

const mockApplications = createMockApplications(mockJobs);
const filtersSchema = z.object({
    page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().optional(), sort: z.enum(['newest', 'oldest']).default('newest'),
    status: z.array(z.enum(['submitted', 'reviewing', 'interview', 'hired', 'rejected', 'withdrawn'])).optional(),
}).strict();
export function resetMockApplications() { candidateInterviewStores().clear(); }
export async function handleMockApplications(request: Request): Promise<Response | undefined> {
    if (isCandidateInterviewRequest(request)) return handleCandidateInterviews(request);
    const url = new URL(request.url);
    if (url.pathname !== '/api/bff/applications' || request.method !== 'GET') return;
    const session = await readRequestIdentity(request); const user = session?.user;
    if (!user || user.status !== 'active') return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (user.role !== 'candidate') return apiError(403, 'FORBIDDEN', 'Chỉ ứng viên được xem hồ sơ ứng tuyển.');
    const scenario = request.headers.get('x-mock-scenario');
    await new Promise(resolve => setTimeout(resolve, scenario === 'slow' ? 1500 : 200));
    if (scenario === 'error') return apiError(500, 'INTERNAL_ERROR', 'Không thể tải hồ sơ ứng tuyển.');
    if (scenario === 'unauthorized') return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (scenario === 'forbidden') return apiError(403, 'FORBIDDEN', 'Không có quyền truy cập.');
    const query = Object.fromEntries(url.searchParams);
    const statuses = [...url.searchParams.getAll('status'), ...url.searchParams.getAll('status[]')].flatMap(value => value.split(',')); delete query['status[]'];
    const parsed = filtersSchema.safeParse({ ...query, ...(statuses.length ? { status: statuses } : {}) });
    if (!parsed.success) return apiError(422, 'VALIDATION_FAILED', 'Bộ lọc không hợp lệ.');
    const { page, pageSize, status, sort, q } = parsed.data;
    const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    const submitted = getSubmittedMockApplications(user.id);
    const allApplications = [...submitted, ...mockApplications.filter(item => !submitted.some(entry => entry.jobId === item.jobId))];
    const items = (scenario === 'empty' ? [] : allApplications).filter(item => (!status || status.includes(item.status)) && (!q || normalize(`${item.job.title} ${item.job.company.name}`).includes(normalize(q))))
        .toSorted((a, b) => (sort === 'oldest' ? 1 : -1) * a.appliedAt.localeCompare(b.appliedAt));
    return Response.json({ items: items.slice((page - 1) * pageSize, page * pageSize), meta: { page, pageSize, totalItems: items.length, totalPages: Math.ceil(items.length / pageSize) } } satisfies components['schemas']['ApplicationPage'], { headers: { 'Cache-Control': 'no-store' } });
}
