import { z } from 'zod';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { apiError } from '@/server/bff/responses';
import { administrativeLocationsSchema } from '@/features/admin/schemas/expansion';
const id = z.number().int().positive().safe();
const upstream = z.object({ data: z.array(z.object({ id, code: z.string(), name: z.string(), type: z.enum(['PROVINCE', 'WARD']), parentId: id.nullish() })) });
export async function handleAdminAdministrativeLocations(request: Request, baseUrl: string) {
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'admin') return apiError(403, 'FORBIDDEN', 'Chỉ quản trị viên được truy cập.');
    if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Địa giới hành chính chỉ hỗ trợ đọc.');
    const params = new URL(request.url).searchParams;
    const parent = params.get('parentId');
    if ([...params.keys()].some(key => key !== 'parentId') || params.getAll('parentId').length > 1 || parent !== null && (!/^[1-9]\d*$/.test(parent) || !Number.isSafeInteger(Number(parent))))
      return apiError(422, 'VALIDATION_FAILED', 'Mã địa điểm cha không hợp lệ.');
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/job-locations${parent ? '?parentId=' + parent : ''}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}` }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return apiError([400, 422].includes(response.status) ? 422 : [401, 403, 429].includes(response.status) ? response.status : 503, [400, 422].includes(response.status) ? 'VALIDATION_FAILED' : response.status === 403 ? 'FORBIDDEN' : response.status === 401 ? 'UNAUTHENTICATED' : response.status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Không thể tải địa giới hành chính.');
    const rows = upstream.parse(await response.json()).data;
    if (rows.some(row => (row.parentId ?? null) !== (parent ? Number(parent) : null))) throw new Error('Parent mismatch');
    return Response.json(administrativeLocationsSchema.parse({ source: 'jobs-administrative-locations', items: rows.map(row => ({
      id: String(row.id), code: row.code, name: row.name, type: row.type, ...(row.parentId == null ? {} : { parentId: String(row.parentId) }),
    })) }), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể tải địa giới hành chính. Vui lòng thử lại.'); }
}
