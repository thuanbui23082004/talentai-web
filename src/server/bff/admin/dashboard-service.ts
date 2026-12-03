import { getBackendTimeoutMs } from '@/lib/env';
import { z } from 'zod';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { apiError } from '@/server/bff/responses';

const basePath = '/api/bff/admin/';
const paths = new Set(['stats/overview', 'stats/timeseries', 'activity-logs']);
const nonnegative = z.number().int().nonnegative();
const companyPage = z.object({ data: z.object({
  content: z.array(z.object({ createdAt: z.string() })), totalElements: nonnegative, totalPages: nonnegative,
}) });
const reportPage = z.object({ code: z.number(), data: z.object({ totalElements: nonnegative }) });
const jobPage = z.object({ data: z.object({ totalElements: nonnegative }) });
const paymentStats = z.object({ totalRevenue: z.number().nonnegative() });
const auditRecord = z.object({ id: z.uuid(), actorRole: z.string().nullish(), action: z.string(),
  description: z.string().nullish(), actorId: z.uuid().nullish(), resourceType: z.string().nullish(), resourceId: z.string().nullish(), createdAt: z.iso.datetime({ offset: true }), oldValue: z.string().nullish(), newValue: z.string().nullish() });
const auditPage = z.object({ code: z.number(), data: z.object({ content: z.array(auditRecord), totalElements: nonnegative, totalPages: nonnegative }) });
const auditDetailPath = /^activity-logs\/([^/]+)$/;
export function normalizeAdminAuditAction(resource: string | null | undefined, action: string) {
  if (action.includes('.')) return action;
  const prefix: Record<string, string> = { COMPANY: 'company', INDUSTRY: 'catalog', USER_REPORT: 'report', COMPANY_DOCUMENT: 'document' };
  return prefix[resource ?? ''] ? `${prefix[resource ?? '']}.${action.toLowerCase()}` : action;
}
const auditStates = new Set(['ACTIVE', 'SUSPENDED', 'UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED', 'RESOLVED', 'DISMISSED', 'INVESTIGATING']);
function mapAudit(log: z.infer<typeof auditRecord>) {
  const targets: Record<string, string> = { INDUSTRY: 'catalog', USER_REPORT: 'report', COMPANY_DOCUMENT: 'document' };
  return { id: log.id, actorRole: 'admin' as const, actorId: log.actorId ?? undefined,
    action: normalizeAdminAuditAction(log.resourceType, log.action), targetType: log.resourceType ? targets[log.resourceType] ?? log.resourceType.toLowerCase() : undefined,
    targetId: log.resourceId ?? undefined, description: log.description ?? undefined,
    ...((auditStates.has(log.oldValue ?? '') || auditStates.has(log.newValue ?? '')) ? { stateChange: { ...(auditStates.has(log.oldValue ?? '') ? { before: log.oldValue } : {}), ...(auditStates.has(log.newValue ?? '') ? { after: log.newValue } : {}) } } : {}),
    metadata: log.description ? { note: log.description } : undefined, occurredAt: log.createdAt, result: 'success' as const };
}
function companyBucket(day: string, interval: string) {
  if (interval === 'month') return `${day.slice(0, 7)}-01`;
  if (interval === 'day') return day;
  const value = new Date(`${day}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - (value.getUTCDay() + 6) % 7);
  return value.toISOString().slice(0, 10);
}
const date = z.iso.date();

export function isAdminDashboardRequest(request: Request) {
  const pathname = new URL(request.url).pathname, route = pathname.slice(basePath.length);
  return pathname.startsWith(basePath) && (paths.has(route) || auditDetailPath.test(route));
}

export async function handleAdminDashboard(request: Request, baseUrl: string): Promise<Response> {
  if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
  const source = new URL(request.url);
  const route = source.pathname.slice(basePath.length);
  const detailId = auditDetailPath.exec(route)?.[1];
  if (detailId && (!z.uuid().safeParse(detailId).success || source.search))
    return apiError(422, 'VALIDATION_FAILED', 'Mã nhật ký không hợp lệ.');
  const from = source.searchParams.get('from');
  const to = source.searchParams.get('to');
  const range = route === 'activity-logs' ? z.iso.datetime({ offset: true }) : date;
  if ((from && !range.safeParse(from).success) || (to && !range.safeParse(to).success) || (from && to && Date.parse(from) > Date.parse(to)))
    return apiError(422, 'VALIDATION_FAILED', 'Khoảng ngày không hợp lệ.');
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'admin') return apiError(403, 'FORBIDDEN', 'Chỉ quản trị viên được xem thống kê.');
    const access = identity.access;
    async function read<T>(path: string, schema: z.ZodType<T>): Promise<T> {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/${path}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${access}` },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(8000)),
      });
      if (!response.ok) throw apiError([401, 403, 404, 429].includes(response.status) ? response.status : 503,
        response.status === 401 ? 'UNAUTHENTICATED' : response.status === 403 ? 'FORBIDDEN' : response.status === 404 ? 'NOT_FOUND' : response.status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Không thể tải số liệu quản trị.');
      return schema.parse(await response.json());
    }
    if (detailId) {
      const log = (await read(`admin/audit-logs/${detailId}`, z.object({ data: auditRecord }))).data;
      if (log.id !== detailId || log.actorRole?.toUpperCase().replace(/^ROLE_/, '') !== 'ADMIN')
        return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhật ký quản trị.');
      return Response.json(mapAudit(log), { headers: { 'Cache-Control': 'private, no-store' } });
    }
    async function companies(path = 'admin/companies?page=0&size=100') { return (await read(path, companyPage)).data; }
    // New admin list APIs supply counts for existing cards. Older local gateways
    // may not expose them yet; absent/error counts stay absent, never become zero/mock.
    const countPage = z.object({ items: z.array(z.unknown()), page: nonnegative, size: z.number().int().positive(), totalElements: nonnegative, totalPages: nonnegative });
    async function optionalCounts(kind: 'users' | 'jobs') {
      try {
        if (kind === 'users') {
          const schema = z.object({ success: z.literal(true), data: countPage });
          const total = (await read('admin/users?page=0&size=1', schema)).data.totalElements;
          const [candidates, recruiters] = await Promise.all(['CANDIDATE', 'RECRUITER'].map(async role => (await read(`admin/users?page=0&size=1&role=${role}`, schema)).data.totalElements));
          return { total, candidates, recruiters };
        }
        const schema = z.object({ code: z.literal(200), data: countPage });
        const total = (await read('admin/jobs?page=0&size=1', schema)).data.totalElements;
        const [pending, open] = await Promise.all(['PENDING_REVIEW', 'ACTIVE'].map(async status => (await read(`admin/jobs?page=0&size=1&status=${status}`, schema)).data.totalElements));
        return { total, pending, open };
      } catch (failure) {
        if (failure instanceof Response && [401, 403].includes(failure.status)) throw failure;
        return null;
      }
    }
    async function optional<T>(operation: Promise<T>): Promise<T | null> {
      try { return await operation; } catch (error) {
        if (error instanceof Response && [401, 403].includes(error.status)) throw error;
        return null;
      }
    }
    if (route === 'stats/overview') {
      const [pending, totalCompanies, verified, reports, revenue, users, adminJobs] = await Promise.all([
        optional(companies('admin/companies?verificationStatus=PENDING&page=0&size=1')),
        optional(companies('admin/companies?page=0&size=1')),
        optional(companies('admin/companies?verificationStatus=VERIFIED&page=0&size=1')),
        optional(read('admin/reports?status=PENDING&page=0&size=1', reportPage)),
        optional(read('admin/orders/statistics', paymentStats)),
        optionalCounts('users'), optionalCounts('jobs'),
      ]);
      const openJobs = adminJobs && 'open' in adminJobs ? adminJobs.open : (await optional(read('jobs?sort=publishedAt,desc&page=0&size=1', jobPage)))?.data.totalElements;
      return Response.json({ availableMetrics: ['new_companies'], ...((totalCompanies || pending || verified) ? { companies: { ...(totalCompanies ? { total: totalCompanies.totalElements } : {}), ...(pending ? { pending: pending.totalElements } : {}), ...(verified ? { verified: verified.totalElements } : {}) } } : {}),
        ...(users ? { users } : {}),
        jobs: { ...(adminJobs ? { total: adminJobs.total } : {}), byStatus: { ...(openJobs === undefined ? {} : { open: openJobs }), ...(adminJobs && 'pending' in adminJobs ? { pending_review: adminJobs.pending } : {}) } }, ...(reports ? { reports: { open: reports.data.totalElements } } : {}),
        ...(revenue ? { revenue: { total: revenue.totalRevenue } } : {}) },
      { headers: { 'Cache-Control': 'private, no-store' } });
    }
    if (route === 'stats/timeseries') {
      const interval = source.searchParams.get('interval') ?? 'day';
      if (source.searchParams.get('metric') !== 'new_companies' || !['day', 'week', 'month'].includes(interval))
        return apiError(422, 'VALIDATION_FAILED', 'Chỉ số thống kê không được hỗ trợ.');
      const counts = new Map<string, number>();
      for (let page = 0; page < 100; page++) {
        const result = await companies(`admin/companies?page=${page}&size=100`);
        if (result.totalElements > 1000) throw apiError(503, 'SERVICE_UNAVAILABLE', 'Nguồn chưa có API tổng hợp; dữ liệu vượt giới hạn thống kê an toàn.');
        for (const item of result.content) {
          const created = new Date(item.createdAt);
          if (!Number.isFinite(created.getTime())) throw new Error('Invalid source timestamp');
          const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(created);
          if (date.safeParse(day).success && (!from || day >= from) && (!to || day <= to)) {
            const bucket = companyBucket(day, interval);
            counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
          }
        }
        if (page + 1 >= result.totalPages) break;
        if (page === 99) throw apiError(503, 'SERVICE_UNAVAILABLE', 'Dữ liệu thống kê vượt giới hạn đọc.');
      }
      return Response.json({ metric: 'new_companies', interval, points: [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => ({ date: day, value })) },
        { headers: { 'Cache-Control': 'private, no-store' } });
    }
    if (route === 'activity-logs') {
      const requestedPage = Number(source.searchParams.get('page') ?? 1);
      const pageSize = Number(source.searchParams.get('pageSize') ?? 20);
      if (!Number.isInteger(requestedPage) || requestedPage < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100)
        return apiError(422, 'VALIDATION_FAILED', 'Trang nhật ký không hợp lệ.');
      const role = source.searchParams.get('role');
      const resultFilter = source.searchParams.get('result');
      const userId = source.searchParams.get('userId');
      if (role && !['admin', 'candidate', 'recruiter'].includes(role) || resultFilter && !['success', 'failure'].includes(resultFilter) || userId && !z.uuid().safeParse(userId).success)
        return apiError(422, 'VALIDATION_FAILED', 'Bộ lọc nhật ký không hợp lệ.');
      const items: Array<{ id: string; actorRole: 'admin'; actorId?: string; targetType?: string; targetId?: string; action: string; description?: string; metadata?: { note: string }; occurredAt: string; result: 'success' }> = [];
      const query = new URLSearchParams({ size: '100' });
      if (userId) query.set('actorId', userId);
      const action = source.searchParams.get('action');
      if (action) query.set('action', action.includes('.') ? action.slice(action.lastIndexOf('.')+1).toUpperCase() : action);
      const target = source.searchParams.get('targetType');
      const resourceTypes: Record<string, string> = { company: 'COMPANY', catalog: 'INDUSTRY', report: 'USER_REPORT', document: 'COMPANY_DOCUMENT' };
      if (target && resourceTypes[target]) query.set('resourceType', resourceTypes[target]);
      const limit = 100;
      for (let page = 0; page < limit; page++) {
        query.set('page', String(page));
        const data = (await read(`admin/audit-logs?${query}`, auditPage)).data;
        for (const log of data.content) {
          if (log.actorRole?.toUpperCase().replace(/^ROLE_/, '') !== 'ADMIN' || role && role !== 'admin' || resultFilter === 'failure') continue;
          const at = Date.parse(log.createdAt);
          if ((from && at < Date.parse(from)) || (to && at > Date.parse(to))) continue;
          const targetType = log.resourceType === 'INDUSTRY' ? 'catalog' : log.resourceType === 'USER_REPORT' ? 'report' : log.resourceType === 'COMPANY_DOCUMENT' ? 'document' : log.resourceType?.toLowerCase();
          if (target && targetType !== target) continue;
          items.push({ id: log.id, actorRole: 'admin', actorId: log.actorId ?? undefined, targetType, targetId: log.resourceId ?? undefined,
            action: normalizeAdminAuditAction(log.resourceType, log.action), description: log.description ?? undefined, metadata: log.description ? { note: log.description } : undefined,
            occurredAt: log.createdAt, result: 'success' });
        }
        if (page + 1 >= data.totalPages) break;
        if (page === limit - 1) throw apiError(503, 'SERVICE_UNAVAILABLE', 'Nhật ký vượt giới hạn đọc; vui lòng thu hẹp bộ lọc.');
      }
      items.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
      const totalItems = items.length;
      return Response.json({ items: items.slice((requestedPage - 1) * pageSize, requestedPage * pageSize), meta: { page: requestedPage, pageSize, totalPages: Math.ceil(totalItems / pageSize), totalItems } },
        { headers: { 'Cache-Control': 'private, no-store' } });
    }
    return apiError(404, 'NOT_FOUND', 'Không tìm thấy dữ liệu.');
  } catch (failure) {
    return failure instanceof Response ? failure : apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể tải số liệu quản trị. Vui lòng thử lại.');
  }
}
