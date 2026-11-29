import { z } from 'zod';
import { getBackendTimeoutMs } from '@/lib/env';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { apiError } from '@/server/bff/responses';
import { businessTaxCodeSchema, householdBusinessCodeSchema, taxIndustrySchema, householdBusinessSchema } from '@/features/admin/schemas/companies';

const route = /^\/api\/bff\/admin\/tax-lookup\/(industries|household-business)\/([^/]+)$/;
const upstreamHousehold = householdBusinessSchema.extend({
  ownerName: z.string().nullish(), address: z.string().nullish(),
  taxDepartment: z.string().nullish(), status: z.string().nullish(),
});
export function isAdminTaxLookupRequest(request: Request) { return route.test(new URL(request.url).pathname); }

export async function handleAdminTaxLookup(request: Request, baseUrl: string): Promise<Response> {
  if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Tra cứu chỉ hỗ trợ đọc dữ liệu.');
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'admin') return apiError(403, 'FORBIDDEN', 'Chỉ quản trị viên được tra cứu.');
    const source = new URL(request.url), match = route.exec(source.pathname);
    if (!match) return apiError(404, 'NOT_FOUND', 'Không tìm thấy chức năng tra cứu.');
    const [, kind, raw] = match;
    const code = (kind === 'industries' ? businessTaxCodeSchema : householdBusinessCodeSchema).safeParse(raw);
    if (!code.success || source.search) return apiError(422, 'VALIDATION_FAILED', 'Mã tra cứu không hợp lệ.');
    const endpoint = kind === 'industries' ? 'tax-lookup/' + code.data + '/industries' : 'tax-lookup/household-business/' + code.data;
    const upstream = await fetch(baseUrl.replace(/\/$/, '') + '/' + endpoint, {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + identity.access },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(10000)),
    });
    if (!upstream.ok) {
      const status = upstream.status === 400 ? 422 : [401, 403, 404, 422, 429].includes(upstream.status) ? upstream.status : 503;
      return apiError(status, status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : status === 422 ? 'VALIDATION_FAILED' : status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Không thể tra cứu thông tin đăng ký kinh doanh.');
    }
    const body: unknown = await upstream.json();
    if (kind === 'industries') {
      const value = z.object({ data: z.array(taxIndustrySchema) }).parse(body).data;
      return Response.json(value, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const value = z.object({ data: upstreamHousehold }).parse(body).data;
    if (value.code !== code.data) throw new Error('Mismatched household lookup');
    return Response.json(householdBusinessSchema.parse({ ...value, ownerName: value.ownerName ?? undefined,
      address: value.address ?? undefined, taxDepartment: value.taxDepartment ?? undefined, status: value.status ?? undefined }),
    { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể tra cứu thông tin đăng ký kinh doanh.');
  }
}
