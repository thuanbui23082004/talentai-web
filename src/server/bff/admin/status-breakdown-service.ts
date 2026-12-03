import { z } from 'zod';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { apiError } from '@/server/bff/responses';
import { getBackendTimeoutMs } from '@/lib/env';
import { statusBreakdownSchema } from '@/features/admin/schemas/expansion';
import { adminOrderStatisticsSchema } from '@/features/admin/schemas/orders';
const count = z.number().int().nonnegative();
const userPage = z.object({ success: z.literal(true), data: z.object({ totalElements: count }) });
const jobPage = z.object({ code: z.literal(200), data: z.object({ totalElements: count }) });
const companyPage = z.object({ data: z.object({ totalElements: count }) });
const industries = z.object({ data: z.array(z.object({ id: z.number().int().positive().safe(), name: z.string(), companyCount: count.nullish() })) });
const statuses = ['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'PAUSED', 'CLOSED', 'EXPIRED', 'HIDDEN'] as const;
export async function handleAdminStatusBreakdown(request: Request, baseUrl: string) {
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'admin') return apiError(403, 'FORBIDDEN', 'Chỉ quản trị viên được truy cập.');
    if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Thống kê chỉ hỗ trợ đọc.');
    if (new URL(request.url).search) return apiError(422, 'VALIDATION_FAILED', 'Nguồn chỉ hỗ trợ snapshot toàn thời gian.');
    async function read<T>(path: string, schema: z.ZodType<T>) {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/${path}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${identity!.access}` },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(8000)) });
      if (!response.ok) throw apiError([401, 403, 429].includes(response.status) ? response.status : 503, response.status === 401 ? 'UNAUTHENTICATED' : response.status === 403 ? 'FORBIDDEN' : response.status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Không thể tải nhóm số liệu này.');
      return schema.parse(await response.json());
    }
    const userCount = async (filter: string) => (await read(`admin/users?page=0&size=1${filter}`, userPage)).data.totalElements;
    const jobCount = async (filter: string) => (await read(`admin/jobs?page=0&size=1${filter}`, jobPage)).data.totalElements;
    const companyCount = async (filter: string) => (await read(`admin/companies?page=0&size=1${filter}`, companyPage)).data.totalElements;
    // Fixed number of count-only calls. Never scan paginated account/job data or
    // sum roles to infer total; a user may hold more than one role.
    const groups = {
      users: async () => {
        const [total, candidates, recruiters, admins, active, locked, disabled] = await Promise.all(['', '&role=CANDIDATE', '&role=RECRUITER', '&role=ADMIN', '&status=ACTIVE&locked=false', '&locked=true', '&status=DISABLED'].map(userCount));
        return { total, candidates, recruiters, admins, active, locked, disabled };
      },
      companies: async () => {
        const [total, verified, pending, rejected, unverified, suspended] = await Promise.all(['', '&verificationStatus=VERIFIED', '&verificationStatus=PENDING', '&verificationStatus=REJECTED', '&verificationStatus=UNVERIFIED', '&status=SUSPENDED'].map(companyCount));
        return { total, verified, pending, rejected, unverified, suspended };
      },
      jobs: async () => {
        const [total, includingDeleted, ...counts] = await Promise.all(['', '&includeDeleted=true', ...statuses.map(status => '&status=' + status)].map(jobCount));
        if (includingDeleted < total) throw new Error('Inconsistent deletion snapshot');
        return { total, includingDeleted, softDeleted: includingDeleted - total, byStatus: Object.fromEntries(statuses.map((status, i) => [status, counts[i]])) };
      },
      industries: async () => (await read('admin/industries', industries)).data.map(row => ({ id: String(row.id), name: row.name, ...(row.companyCount == null ? {} : { companyCount: row.companyCount }) })),
      finance: async () => read('admin/orders/statistics', adminOrderStatisticsSchema),
    };
    const names = ['users', 'companies', 'jobs', 'industries', 'finance'] as const;
    const results = await Promise.allSettled(names.map(name => groups[name]()));
    const unavailableSections: string[] = [], data: Record<string, unknown> = {};
    for (let index = 0; index < results.length; index++) {
      const result = results[index];
      if (result.status === 'fulfilled') data[names[index]] = result.value;
      else {
        if (result.reason instanceof Response && [401, 403].includes(result.reason.status)) return result.reason;
        unavailableSections.push(names[index]);
      }
    }
    if (unavailableSections.length === names.length) return apiError(503, 'SERVICE_UNAVAILABLE', 'Chưa thể thu thập các nhóm thống kê. Vui lòng thử lại.');
    return Response.json(statusBreakdownSchema.parse({ ...data, unavailableSections, collectedAt: new Date().toISOString() }), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể tải thống kê. Vui lòng thử lại.'); }
}
