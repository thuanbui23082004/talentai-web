import { z } from 'zod';
import { catalogItemSchema, catalogPageSchema } from '@/features/admin/schemas/content';
import { apiError } from '@/server/bff/responses';
import { hasValidCsrf, isTrustedOrigin } from '@/server/bff/auth/cookies';
import { moderationContext, finishError, moderationError, exclusiveWrite } from './moderation-upstream';

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const location = z.object({ id, name: z.string().min(1).max(255), region: z.string().max(100).nullish() });
const envelope = z.object({ code: z.literal(200), data: location });
const usage = z.object({ code: z.literal(200), data: z.object({ locationId: id, inUse: z.boolean(), companyCount: z.number().int().nonnegative() }) });
const input = z.object({ name: z.string().trim().min(1).max(255), region: z.string().trim().max(100).optional(), isActive: z.literal(true), description: z.literal('').optional(), parentId: z.never().optional(), industryId: z.never().optional(), aliases: z.array(z.never()).max(0).optional() }).strict();
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const mapped = (row: z.infer<typeof location>, count?: number) => catalogItemSchema.parse({ id: String(row.id), name: row.name, region: row.region ?? undefined, type: 'locations', isActive: true, ...(count === undefined ? {} : { usageCount: count }) });

export async function handleAdminLocations(request: Request, baseUrl: string, itemId?: string): Promise<Response> {
  try {
    if (request.method !== 'GET' && (!isTrustedOrigin(request) || !hasValidCsrf(request))) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
    const call = await moderationContext(request, baseUrl, 'ADMIN_CATALOG_DATA_MODE'), source = new URL(request.url);
    if (itemId && (!/^[1-9]\d*$/.test(itemId) || !Number.isSafeInteger(Number(itemId)))) return moderationError(422);
    if (!(itemId ? ['GET', 'PUT', 'DELETE'] : ['GET', 'POST']).includes(request.method)) return moderationError(405);
    const path = `admin/locations${itemId ? `/${itemId}` : ''}`;
    if (request.method === 'GET' && !itemId) {
      if ([...source.searchParams.keys()].some(key => !['page','pageSize','q','isActive'].includes(key))) return moderationError(422);
      if ([...source.searchParams.keys()].some(key => source.searchParams.getAll(key).length !== 1)) return moderationError(422);
      const query = z.object({ page: z.coerce.number().int().min(1).max(10001).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20), q: z.string().trim().max(150).default(''), isActive: z.literal('true').optional() }).safeParse(Object.fromEntries(source.searchParams));
      if (!query.success) return moderationError(422);
      const { page, pageSize, q } = query.data;
      const rows = z.object({ code: z.literal(200), data: z.array(location) }).parse(await call(path)).data.filter(row => row.name.toLocaleLowerCase('vi').includes(q.toLocaleLowerCase('vi')));
      return reply(catalogPageSchema.parse({ items: rows.slice((page-1)*pageSize,page*pageSize).map(row => mapped(row)), meta: { page, pageSize, totalItems: rows.length, totalPages: Math.ceil(rows.length/pageSize) } }));
    }
    if (source.search) return moderationError(422);
    if (request.method === 'GET') {
      const [raw, counts] = await Promise.all([call(path), call(path+'/usage')]);
      const row = envelope.parse(raw).data, count = usage.parse(counts).data;
      if (String(row.id) !== itemId || count.locationId !== row.id || count.inUse !== (count.companyCount > 0)) return moderationError(503);
      return reply(mapped(row, count.companyCount));
    }
    return await exclusiveWrite(`catalog:locations:${itemId ?? 'create'}`, async () => {
      if (request.method === 'DELETE') {
        z.object({ code: z.literal(200), data: z.null().optional() }).parse(await call(path,'DELETE'));
        return new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } });
      }
      const parsed = input.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return apiError(422,'VALIDATION_FAILED','Tên địa điểm bắt buộc, tối đa 255 ký tự; vùng tối đa 100 ký tự.');
      const value = parsed.data, region = value.region || null;
      const row = envelope.parse(await call(path,request.method,{ name: value.name, region })).data;
      if (itemId && String(row.id) !== itemId || row.name !== value.name || (row.region ?? null) !== region) return moderationError(503);
      return reply(mapped(row), request.method === 'POST' ? 201 : 200);
    });
  } catch (error) { return finishError(error); }
}
