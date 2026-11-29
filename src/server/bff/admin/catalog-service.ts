import { getBackendTimeoutMs } from '@/lib/env';
import { z } from 'zod';
import { catalogInputSchema, catalogItemSchema, catalogPageSchema } from '@/features/admin/schemas/content';
import { hasValidCsrf, isTrustedOrigin } from '@/server/bff/auth/cookies';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { apiError } from '@/server/bff/responses';

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const industry = z.object({ id, name: z.string(), description: z.string().nullish(), companyCount: z.number().int().nonnegative().nullish() });
const skill = z.object({ skillId: id, skillName: z.string() });
const skillPage = z.object({ data: z.object({ items: z.array(skill), page: z.number().int().nonnegative(), size: z.number().int().positive(), totalElements: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }) });
const matchPath = /^\/api\/bff\/admin\/catalog\/(industries|skills|locations)(?:\/([^/]+))?$/;
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const failure = (status: number) => apiError([400, 422].includes(status) ? 422 : [401, 403, 404, 409, 429].includes(status) ? status : 503,
  [400, 422].includes(status) ? 'VALIDATION_FAILED' : status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : status === 409 ? 'CONFLICT' : status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Không thể xử lý danh mục. Vui lòng kiểm tra lại.');
const mapIndustry = (item: z.infer<typeof industry>) => catalogItemSchema.parse({ id: String(item.id), type: 'industries', name: item.name, description: item.description ?? undefined, isActive: true, usageCount: item.companyCount ?? undefined });
const mapSkill = (item: z.infer<typeof skill>) => catalogItemSchema.parse({ id: String(item.skillId), type: 'skills', name: item.skillName, isActive: true });

export function isAdminCatalogServiceRequest(request: Request) { return matchPath.test(new URL(request.url).pathname); }

export async function handleAdminCatalogService(request: Request, baseUrl: string): Promise<Response> {
  const source = new URL(request.url), match = matchPath.exec(source.pathname);
  if (!match) return failure(404);
  const [, type, itemId] = match;
  if (!(itemId ? ['PUT', 'DELETE'].includes(request.method) : ['GET', 'POST'].includes(request.method))) return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
  if (request.method !== 'GET' && (!isTrustedOrigin(request) || !hasValidCsrf(request))) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return failure(401);
    if (identity.user.role !== 'admin') return failure(403);
    if (type === 'locations' && request.method !== 'GET') return apiError(503, 'SERVICE_UNAVAILABLE', 'Backend chưa có API quản trị địa điểm.');
    if (itemId && (!/^[1-9]\d*$/.test(itemId) || !Number.isSafeInteger(Number(itemId)))) return failure(422);
    const call = (path: string, method = 'GET', body?: unknown) => fetch(`${baseUrl.replace(/\/$/, '')}/${path}`, {
      method, headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(8000)),
    });
    const path = `${type === 'industries' ? 'admin/industries' : 'skills'}${itemId ? `/${itemId}` : ''}`;
    if (request.method === 'GET') {
      const page = Number(source.searchParams.get('page') ?? 1), pageSize = Number(source.searchParams.get('pageSize') ?? 20);
      const active = source.searchParams.get('isActive');
      if (!Number.isInteger(page) || page < 1 || page > 10001 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100 || active && !['true', 'false'].includes(active) || source.searchParams.has('parentId') || source.searchParams.has('industryId')) return failure(422);
      if (active === 'false') return failure(422);
      const q = source.searchParams.get('q')?.trim() ?? '';
      if (q.length > (type === 'skills' ? 100 : 150)) return failure(422);
      if (type === 'locations') {
        const upstream = await call('locations');
        if (!upstream.ok) return failure(upstream.status);
        const rows = z.object({ data: z.array(z.object({ id, name: z.string() })) }).parse(await upstream.json()).data
          .filter(item => item.name.toLocaleLowerCase('vi').includes(q.toLocaleLowerCase('vi')))
          .map(item => catalogItemSchema.parse({ id: String(item.id), type: 'locations', name: item.name, isActive: true }));
        return reply(catalogPageSchema.parse({ items: rows.slice((page - 1) * pageSize, page * pageSize), meta: { page, pageSize, totalItems: rows.length, totalPages: Math.ceil(rows.length / pageSize) } }));
      }
      const upstream = await call(type === 'skills' ? `skills?${new URLSearchParams({ q, page: String(page - 1), size: String(pageSize) })}` : path);
      if (!upstream.ok) return failure(upstream.status);
      if (type === 'skills') {
        const result = skillPage.parse(await upstream.json()).data;
        return reply(catalogPageSchema.parse({ items: result.items.map(mapSkill), meta: { page: result.page + 1, pageSize: result.size, totalItems: result.totalElements, totalPages: result.totalPages } }));
      }
      const rows = z.object({ data: z.array(industry) }).parse(await upstream.json()).data.map(mapIndustry).filter(item => item.name.toLocaleLowerCase('vi').includes(q.toLocaleLowerCase('vi')));
      return reply(catalogPageSchema.parse({ items: rows.slice((page - 1) * pageSize, page * pageSize), meta: { page, pageSize, totalItems: rows.length, totalPages: Math.ceil(rows.length / pageSize) } }));
    }
    if (request.method === 'DELETE') {
      const upstream = await call(path, 'DELETE');
      return upstream.ok ? new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } }) : failure(upstream.status);
    }
    const parsed = catalogInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422);
    const value = parsed.data;
    // These services do not persist status, parent/industry links or aliases. Never acknowledge a dropped edit.
    if (!value.isActive || value.parentId || value.industryId || value.aliases?.length || type === 'skills' && (value.name.length > 100 || value.description)) return failure(422);
    const upstream = await call(path, request.method, type === 'industries' ? { name: value.name, description: value.description ?? '' } : { skillName: value.name });
    if (!upstream.ok) return failure(upstream.status);
    const body = await upstream.json();
    return reply(type === 'industries' ? mapIndustry(z.object({ data: industry }).parse(body).data) : mapSkill(z.object({ data: skill }).parse(body).data), request.method === 'POST' ? 201 : 200);
  } catch (error) {
    // Log only error classes/field paths, never tokens, payloads or provider messages.
    console.warn('Admin catalog upstream failed', { type, error: error instanceof Error ? error.name : 'UnknownError',
      ...(error instanceof z.ZodError ? { fields: error.issues.map(issue => issue.path.join('.')) } : {}) });
    return failure(503);
  }
}
