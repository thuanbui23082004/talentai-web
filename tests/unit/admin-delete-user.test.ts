import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import example from '../../contracts/examples/admin-delete-user-request.json';
import { handleBffRequest } from '@/server/bff/handler';
import { handleAdminUsersService } from '@/server/bff/admin/users-service';
import { handleAdminRequest } from '@/server/bff/admin/admin-handler';
import { getAdminUsers, getAdminActivity } from '@/server/bff/admin/admin-users-store';
import { getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import { adminDeleteUserRequestSchema, deleteUserInputSchema } from '@/features/admin/schemas/users';
import { deleteAdminUser } from '@/features/admin/services/users';
import { apiClient } from '@/lib/api';

const base = 'http://gateway.test/api/v1', actorId = '10000000-0000-4000-8000-000000007001', targetId = '10000000-0000-4000-8000-000000007002';
const when = '2026-12-08T00:00:00Z', reason = example.reason;
const rawUser = { id: targetId, email: 'delete@example.test', displayName: 'Test target', roles: ['CANDIDATE'], status: 'DELETED', createdAt: when };
const mockUser = { id: targetId, email: 'delete@example.test', fullName: 'Test target', role: 'candidate' as const, status: 'active' as const, createdAt: when };
function request(id = targetId, body: unknown = { reason }, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/bff/admin/users/' + id, { method: 'DELETE', body: JSON.stringify(body),
    headers: { cookie: 'access_token=delete-unit-token', origin: 'http://localhost', 'x-csrf-token': csrfTokenFor({ access: 'delete-unit-token' }), ...headers } });
}
function network(result: () => Response | Promise<Response>, role = 'ADMIN') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    if (url.endsWith('/auth/me')) return Response.json({ success: true, data: { profile: { id: actorId, email: 'admin@example.test', displayName: 'Admin', roles: [role], status: 'ACTIVE' } } });
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer delete-unit-token');
    expect(init?.cache).toBe('no-store');
    return result();
  });
}
beforeEach(() => {
  vi.stubEnv('DATA_MODE', 'mock'); vi.stubEnv('ADMIN_DATA_MODE', 'real'); vi.stubEnv('BACKEND_API_URL', base);
});
afterEach(() => {
  vi.restoreAllMocks(); vi.unstubAllEnvs();
  getAdminUsers().delete(actorId); getAdminUsers().delete(targetId);
  getRecruiterMockStore().sessions.delete('delete-target-session');
});

describe('real admin deletion', () => {
  it('routes an authenticated DELETE, forwards only the trimmed reason and accepts empty 204', async () => {
    const fetch = network(() => new Response(null, { status: 204 }));
    const response = await handleBffRequest(request(targetId, { reason: '  ' + reason + '  ' }));
    expect(response.status).toBe(204); expect(await response.text()).toBe('');
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    const sent = fetch.mock.calls.find(([, init]) => init?.method === 'DELETE');
    expect(sent?.[0]).toBe(base + '/admin/users/' + targetId);
    expect(JSON.parse(String(sent?.[1]?.body))).toEqual({ reason });
    expect(new Headers(sent?.[1]?.headers).has('cookie')).toBe(false);
  });
  it.each(['CANDIDATE', 'RECRUITER'])('refuses %s before sending a deletion', async role => {
    const fetch = network(() => { throw new Error('must not call'); }, role);
    expect((await handleAdminUsersService(request(), base)).status).toBe(403);
    expect(fetch.mock.calls.every(([, init]) => init?.method !== 'DELETE')).toBe(true);
  });
  it.each([{}, { reason: '' }, { reason: 'abcd' }, { reason: 'x'.repeat(501) }, { reason, roles: ['ADMIN'] }])('rejects invalid bodies before writing', async body => {
    const fetch = network(() => { throw new Error('must not call'); });
    expect((await handleAdminUsersService(request(targetId, body), base)).status).toBe(422);
    expect(fetch.mock.calls.every(([, init]) => init?.method !== 'DELETE')).toBe(true);
  });
  it('rejects missing sessions, CSRF, unsafe origins, query injection and self-deletion', async () => {
    const fetch = network(() => { throw new Error('must not call'); });
    expect((await handleAdminUsersService(request(targetId, { reason }, { cookie: '' }), base)).status).toBe(401);
    for (const headers of [{ 'x-csrf-token': '' }, { origin: 'https://evil.test' }, { 'sec-fetch-site': 'cross-site' }] as Record<string, string>[])
      expect((await handleAdminUsersService(request(targetId, { reason }, headers), base)).status).toBe(403);
    expect((await handleAdminUsersService(request(targetId + '?roles=ADMIN'), base)).status).toBe(422);
    expect((await handleAdminUsersService(request('invalid'), base)).status).toBe(422);
    const self = await handleAdminUsersService(request(actorId), base);
    expect(self.status).toBe(422); expect((await self.json()).error.code).toBe('SELF_ACTION_FORBIDDEN');
    expect(fetch.mock.calls.every(([, init]) => init?.method !== 'DELETE')).toBe(true);
  });
  it.each(['LAST_ADMIN_FORBIDDEN', 'ACCOUNT_ALREADY_DELETED', 'SELF_ACTION_FORBIDDEN'])('preserves the controlled business error %s', async code => {
    network(() => Response.json({ error: { code, message: 'PRIVATE_BACKEND_TEXT' } }, { status: code === 'SELF_ACTION_FORBIDDEN' ? 400 : 409 }));
    const response = await handleAdminUsersService(request(), base);
    expect(response.status).toBe(code === 'SELF_ACTION_FORBIDDEN' ? 422 : 409);
    const body = await response.json(); expect(body.error.code).toBe(code); expect(JSON.stringify(body)).not.toContain('PRIVATE_BACKEND');
  });
  it.each([200, 202, 500])('does not confirm deletion on upstream HTTP %s', async status => {
    const fetch = network(() => Response.json({ message: 'PRIVATE' }, { status }));
    expect((await handleAdminUsersService(request(), base)).status).toBe(503);
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1);
  });
  it('does not retry an uncertain network failure', async () => {
    const fetch = network(() => { throw new Error('PRIVATE_TIMEOUT'); });
    const response = await handleAdminUsersService(request(), base);
    expect(response.status).toBe(503); expect(await response.text()).not.toContain('PRIVATE_TIMEOUT');
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1);
  });
  it('prevents concurrent writes for the same account', async () => {
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const fetch = network(async () => { await gate; return new Response(null, { status: 204 }); });
    const first = handleAdminUsersService(request(), base);
    await vi.waitFor(() => expect(fetch.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1));
    expect((await handleAdminUsersService(request(), base)).status).toBe(409);
    release(); expect((await first).status).toBe(204);
  });
  it('reads deleted accounts, forwards the deleted filter and maps their audit events', async () => {
    const fetch = network(() => Response.json({ success: true, data: { items: [rawUser], page: 0, size: 20, totalElements: 1, totalPages: 1 } }));
    const list = await handleAdminUsersService(new Request('http://localhost/api/bff/admin/users?status=deleted', { headers: { cookie: 'access_token=delete-unit-token' } }), base);
    expect((await list.json()).items[0]).toMatchObject({ status: 'deleted', canUnlock: false });
    expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('status=DELETED');
    fetch.mockRestore();
    network(() => Response.json({ success: true, data: { items: [{ id: targetId, action: 'ACCOUNT_DELETE', actorId, reason, createdAt: when }], page: 0, size: 20, totalElements: 1, totalPages: 1 } }));
    const history = await handleAdminUsersService(new Request('http://localhost/api/bff/admin/users/' + targetId + '/activity', { headers: { cookie: 'access_token=delete-unit-token' } }), base);
    expect((await history.json()).items[0]).toMatchObject({ action: 'user.delete', metadata: { reason } });
  });
});

describe('mock deletion', () => {
  const session = { role: 'admin' as const, userId: actorId, csrf: 'delete-mock-csrf' };
  function call(id = targetId, method = 'DELETE', body: unknown = { reason }) {
    return handleAdminRequest(new NextRequest('http://localhost/api/bff/admin/users/' + id, { method,
      headers: { origin: 'http://localhost', 'X-CSRF-Token': session.csrf }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) }), 'admin/users/' + id, session);
  }
  beforeEach(() => {
    getAdminUsers().set(actorId, { ...mockUser, id: actorId, role: 'admin', roles: ['admin'] });
    getAdminUsers().set(targetId, { ...mockUser });
  });
  it('retains the record and audit, revokes sessions and forbids subsequent edits', async () => {
    getRecruiterMockStore().sessions.set('delete-target-session', { role: 'candidate', userId: targetId, csrf: 'target-csrf' });
    expect((await call())?.status).toBe(204);
    expect(getAdminUsers().get(targetId)).toMatchObject({ status: 'deleted', email: mockUser.email });
    expect(getRecruiterMockStore().sessions.has('delete-target-session')).toBe(false);
    expect(getAdminActivity()[0]).toMatchObject({ action: 'user.delete', targetId, metadata: { reason } });
    expect((await call())?.status).toBe(409);
    expect((await call(targetId + '/role', 'PUT', { roles: ['admin'], reason }))?.status).toBe(409);
    expect((await call(targetId + '/unlock', 'POST', { note: reason }))?.status).toBe(409);
    expect((await call(targetId, 'GET'))?.status).toBe(200);
  });
  it('protects the current administrator and the final active administrator', async () => {
    expect((await (await call(actorId))?.json()).error.code).toBe('SELF_ACTION_FORBIDDEN');
    getAdminUsers().set(actorId, { ...mockUser, id: actorId, role: 'admin', status: 'locked' });
    getAdminUsers().set(targetId, { ...mockUser, role: 'admin', roles: ['admin'] });
    expect((await (await call())?.json()).error.code).toBe('LAST_ADMIN_FORBIDDEN');
  });
});

describe('client deletion contract', () => {
  it('validates the same reason boundaries and rejects extra fields', () => {
    expect(adminDeleteUserRequestSchema.parse({ userId: targetId, reason: '  ' + reason + '  ' }).reason).toBe(reason);
    for (const value of ['abcd', 'x'.repeat(501)]) expect(deleteUserInputSchema.safeParse({ reason: value }).success).toBe(false);
    expect(deleteUserInputSchema.safeParse({ reason, roles: ['ADMIN'] }).success).toBe(false);
  });
  it('keeps business errors as ApiError and only accepts 204 as confirmed success', async () => {
    vi.spyOn(apiClient, 'GET').mockResolvedValue({ data: { csrfToken: 'client-test-csrf' }, response: new Response() });
    const send = vi.spyOn(apiClient, 'DELETE').mockResolvedValue({ error: { error: { code: 'LAST_ADMIN_FORBIDDEN', message: 'PRIVATE' } }, response: new Response(null, { status: 409 }) });
    await expect(deleteAdminUser(targetId, reason)).rejects.toMatchObject({ name: 'ApiError', code: 'LAST_ADMIN_FORBIDDEN' });
    send.mockResolvedValue({ data: undefined, response: new Response(null, { status: 200 }) });
    await expect(deleteAdminUser(targetId, reason)).rejects.toMatchObject({ status: 503 });
    send.mockResolvedValue({ data: undefined, response: new Response(null, { status: 204 }) });
    await expect(deleteAdminUser(targetId, reason)).resolves.toBeUndefined();
  });
});
