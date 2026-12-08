import { z } from 'zod';
import { managedUserSchema, userPageSchema, userRolesInputSchema } from '@/features/admin/schemas/users';
import { logsSchema } from '@/features/admin/schemas';
import { deleteAdminUserUpstream } from './delete-user-service';
import { uuid, instant, moderationReason, paging, backendPage, pageMeta, reply, moderationError, finishError, moderationContext, exclusiveWrite } from './moderation-upstream';

const route = /^\/api\/bff\/admin\/users(?:\/([^/]+)(?:\/(lock|unlock|activity|role))?)?$/;
const roles = z.enum(['ADMIN','RECRUITER','CANDIDATE']);
const rawUser = z.object({ id: uuid, email: z.email(), displayName: z.string().nullish(), roles: z.array(roles).min(1), status: z.enum(['ACTIVE','DISABLED','DELETED']), createdAt: instant, lockedAt: instant.nullish(), lockedReason: z.string().nullish(), phone: z.string().nullish(), address: z.string().nullish() });
const rawHistory = z.object({ id: uuid, action: z.enum(['LOCK','UNLOCK','ROLE_UPDATE','ACCOUNT_DELETE']), actorId: uuid, actorDisplayName: z.string().nullish(), actorEmail: z.string().nullish(), reason: z.string(), createdAt: instant });
const filter = z.object({ ...paging, q: z.string().trim().min(2).max(100).optional(), role: z.enum(['candidate','recruiter','admin']).optional(), status: z.enum(['active','locked','deleted']).optional(), sort: z.enum(['newest','oldest','name']).default('newest') }).strict();
function authData<T extends z.ZodType>(schema: T, value: unknown): z.output<T> { const envelope = z.object({ success: z.literal(true), data: z.unknown() }).parse(value); return schema.parse(envelope.data); }
export function mapAdminUser(raw: z.infer<typeof rawUser>) {
  const primary = raw.roles.includes('ADMIN') ? 'admin' : raw.roles.includes('RECRUITER') ? 'recruiter' : 'candidate';
  return managedUserSchema.parse({ id: raw.id, email: raw.email, fullName: raw.displayName ?? raw.email, role: primary, roles: raw.roles.map(r => r.toLowerCase()), status: raw.status === 'ACTIVE' ? 'active' : raw.status === 'DELETED' ? 'deleted' : 'locked', createdAt: new Date(raw.createdAt).toISOString(), phone: raw.phone ?? undefined, address: raw.address ?? undefined, lockReason: raw.lockedReason ?? undefined, canUnlock: raw.status === 'DISABLED' && !!raw.lockedAt });
}
export function isAdminUsersRequest(request: Request) { return route.test(new URL(request.url).pathname); }
export async function handleAdminUsersService(request: Request, base: string): Promise<Response> {
  try {
    const url = new URL(request.url), match = route.exec(url.pathname);
    if (!match) return moderationError(404);
    const [, userId, action] = match;
    if (userId && !uuid.safeParse(userId).success) return moderationError(422);
    if (request.method === 'DELETE' && userId && !action) return deleteAdminUserUpstream(request, base, userId);
    if (request.method !== (action === 'role' ? 'PUT' : action === 'lock' || action === 'unlock' ? 'POST' : 'GET')) return moderationError(405);
    const call = await moderationContext(request, base);
    if ([...url.searchParams.keys()].some(key => url.searchParams.getAll(key).length > 1)) return moderationError(422);
    if (!userId) {
      const parsed = filter.safeParse(Object.fromEntries(url.searchParams));
      if (!parsed.success) return moderationError(422);
      const q = parsed.data, query = new URLSearchParams({ page: String(q.page - 1), size: String(q.pageSize), sort: q.sort === 'name' ? 'displayName,asc' : `createdAt,${q.sort === 'oldest' ? 'asc' : 'desc'}` });
      if (q.q) query.set('q', q.q);
      if (q.role) query.set('role', q.role.toUpperCase());
      if (q.status) query.set('status', q.status === 'active' ? 'ACTIVE' : q.status === 'deleted' ? 'DELETED' : 'DISABLED');
      const result = authData(backendPage(rawUser), await call(`admin/users?${query}`));
      return reply(userPageSchema.parse({ items: result.items.map(mapAdminUser), meta: pageMeta(result) }));
    }
    if (action === 'activity') {
      const q = z.object(paging).strict().safeParse(Object.fromEntries(url.searchParams));
      if (!q.success) return moderationError(422);
      const query = new URLSearchParams({ page: String(q.data.page-1), size: String(q.data.pageSize) });
      const result = authData(backendPage(rawHistory), await call(`admin/users/${userId}/history?${query}`));
      const mapped = logsSchema.parse({ items: result.items.map(item => ({ id: item.id, action: item.action === 'ROLE_UPDATE' ? 'user.roles' : item.action === 'ACCOUNT_DELETE' ? 'user.delete' : `user.${item.action.toLowerCase()}`, actorName: item.actorDisplayName ?? item.actorEmail ?? item.actorId, actorRole: 'admin', occurredAt: new Date(item.createdAt).toISOString(), result: 'success', metadata: { reason: item.reason } })) });
      return reply({ ...mapped, meta: pageMeta(result) });
    }
    if (url.search) return moderationError(422);
    if (!action) {
      const user = authData(rawUser, await call(`admin/users/${userId}`));
      if (user.id !== userId) return moderationError(503);
      return reply(mapAdminUser(user));
    }
    if (action === 'role') {
      const input = userRolesInputSchema.safeParse(await request.json().catch(() => null));
      if (!input.success) return moderationError(422);
      return await exclusiveWrite(`${base}/users/${userId}`, async () => {
        const requestedRoles = input.data.roles.map(value => value.toUpperCase()).sort();
        const user = authData(rawUser, await call(`admin/users/${userId}/roles`, 'PUT', { roles: requestedRoles, reason: input.data.reason }));
        if (user.id !== userId || [...user.roles].sort().join(',') !== requestedRoles.join(',')) return moderationError(503);
        return reply(mapAdminUser(user));
      });
    }
    const input = (action === 'unlock' ? z.object({ note: moderationReason }) : z.object({ reason: moderationReason })).strict().safeParse(await request.json().catch(()=>null));
    if (!input.success) return moderationError(422);
    const reason = 'reason' in input.data ? input.data.reason : input.data.note;
    return await exclusiveWrite(`${base}/users/${userId}`, async () => {
      const result = await call(`admin/users/${userId}/${action}`, 'PATCH', { reason });
      const user = action === 'lock' ? authData(z.object({ user: rawUser, ownedCompanyIds: z.array(uuid) }), result).user : authData(rawUser, result);
      if (user.id !== userId || (action === 'lock' ? user.status !== 'DISABLED' || !user.lockedAt : user.status !== 'ACTIVE' || !!user.lockedAt)) return moderationError(503);
      return reply(mapAdminUser(user));
    });
  } catch (error) { return finishError(error); }
}
