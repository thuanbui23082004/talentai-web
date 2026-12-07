import { z } from 'zod';
import { dashboardPeriodSchema, dashboardSummarySchema, dashboardTrendsSchema } from '@/lib/api/recruiter-dashboard-schemas';
import { readRequestIdentity } from '../auth/session';
import { apiError } from '../responses';
import { mockDashboard } from './dashboard-mock';

const prefix = '/api/bff/recruiter/dashboard/';
export function isRecruiterDashboardRequest(request: Request) {
    return [prefix + 'summary', prefix + 'application-trends'].includes(new URL(request.url).pathname);
}

export async function handleRecruiterDashboard(request: Request, baseUrl?: string): Promise<Response> {
    if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
    const url = new URL(request.url);
    const trends = url.pathname === prefix + 'application-trends';
    const query = (trends ? z.object({ period: dashboardPeriodSchema.default('6m') }).strict() : z.object({}).strict())
        .safeParse(Object.fromEntries(url.searchParams));
    if (!query.success) return apiError(422, 'VALIDATION_FAILED', 'Khoảng thời gian không hợp lệ.');
    const period = dashboardPeriodSchema.parse(url.searchParams.get('period') ?? '6m');
    try {
        const identity = await readRequestIdentity(request);
        if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
        if (identity.user.role !== 'recruiter') return apiError(403, 'FORBIDDEN', 'Chức năng dành cho nhà tuyển dụng.');
        let payload: unknown;
        if (!baseUrl) {
            const mock = mockDashboard(identity.user.companyId, period);
            payload = trends ? mock.trends : mock.summary;
        } else {
            const endpoint = trends ? `application-trends?period=${period}` : 'summary';
            const response = await fetch(`${baseUrl.replace(/\/$/, '')}/recruiter/dashboard/${endpoint}`, {
                headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}` },
                cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
            });
            if (response.status === 401) return apiError(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn.');
            if (response.status === 403) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem số liệu này.');
            if (response.status === 404) return apiError(404, 'NOT_FOUND', 'Chưa có doanh nghiệp để thống kê.');
            if (response.status === 400) return apiError(422, 'VALIDATION_FAILED', 'Khoảng thời gian không hợp lệ.');
            if (!response.ok) throw new Error('Dashboard source unavailable');
            payload = z.object({ success: z.literal(true), data: z.unknown() }).parse(await response.json()).data;
        }
        const data = trends ? dashboardTrendsSchema.parse(payload) : dashboardSummarySchema.parse(payload);
        if ('period' in data && data.period !== period) throw new Error('Unexpected period');
        return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch {
        return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể tải số liệu tuyển dụng. Vui lòng thử lại.');
    }
}
