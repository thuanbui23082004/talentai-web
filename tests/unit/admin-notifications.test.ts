import { afterEach, describe, expect, it, vi } from 'vitest';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import { handleAdminNotificationCreate } from '@/server/bff/admin/notifications-service';
import { handleNotifications } from '@/server/bff/notifications/service';
import { adminNotificationInputSchema } from '@/features/admin/schemas/notifications';
const state = vi.hoisted(() => ({ role: 'admin', signedIn: true, mode: 'real' }));
const adminId = '11111111-1111-4111-8111-111111111111', recipientId = '22222222-2222-4222-8222-222222222222';
vi.mock('@/server/bff/auth/session', () => ({ readRequestIdentity: async () => state.signedIn ? { user: { id: '11111111-1111-4111-8111-111111111111', role: state.role }, access: 'unit-access' } : null }));
vi.mock('@/lib/env', () => ({ getServerEnv: () => ({ DATA_MODE: 'mock', ADMIN_DATA_MODE: state.mode }), getBackendTimeoutMs: () => 10000 }));
const base = 'http://localhost:8000/api/v1';
const input = { recipientId, type: 'system', channel: 'in_app', title: 'Thông báo test', body: 'Nội dung test riêng' };
const raw = { id: 'test-notification', recipientId, type: 'system', channel: 'in_app', subject: input.title, body: input.body, read: false, createdAt: '2026-12-02T00:00:00Z' };
function request(body: unknown = input, options: { csrf?: boolean; origin?: string; method?: string; query?: string } = {}) {
  return new Request('http://localhost:3100/api/bff/admin/notifications'+(options.query ?? ''), { method: options.method ?? 'POST', headers: { cookie: 'access_token=unit-access', Origin: options.origin ?? 'http://localhost:3100', 'Content-Type': 'application/json', ...(options.csrf === false ? {} : { 'X-CSRF-Token': csrfTokenFor({ access: 'unit-access' }) }) }, ...(options.method === 'GET' ? {} : { body: JSON.stringify(body) }) });
}
function backend(notification: unknown = raw, status = 201) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async url => String(url).includes('/admin/users/') ? Response.json({ success: true, data: { id: recipientId } }) : Response.json({ success: true, data: notification }, { status }));
}
afterEach(() => { vi.restoreAllMocks(); state.role = 'admin'; state.signedIn = true; state.mode = 'real'; });
describe('Admin notification creation', () => {
  it('maps a single in-app recipient and returns accepted without claiming persisted/delivered/read', async () => {
    const fetcher = backend(); const response = await handleAdminNotificationCreate(request(), base);
    expect(response.status).toBe(201); expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(await response.json()).toEqual({ id: raw.id, recipientId, type: 'system', createdAt: raw.createdAt, outcome: 'accepted', persistence: 'unverified', delivery: 'unverified' });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetcher.mock.calls[1][1]?.body))).toEqual({ recipientId, type: 'system', channel: 'in_app', subject: input.title, body: input.body });
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer unit-access');
  });
  it.each(['candidate', 'recruiter'])('rejects non-ADMIN %s before any downstream request', async role => {
    state.role = role; const fetcher = backend(); expect((await handleAdminNotificationCreate(request(), base)).status).toBe(403); expect(fetcher).not.toHaveBeenCalled();
  });
  it('requires a real authenticated session and never falls back to mock creation', async () => {
    const fetcher = backend(); state.signedIn = false; expect((await handleAdminNotificationCreate(request(), base)).status).toBe(401);
    state.signedIn = true; state.mode = 'mock'; expect((await handleAdminNotificationCreate(request(), base)).status).toBe(503); expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([{ csrf: false }, { origin: 'https://other.invalid' }])('requires CSRF and trusted Origin %j', async options => {
    const fetcher = backend(); expect((await handleAdminNotificationCreate(request(input, options), base)).status).toBe(403); expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([{ ...input, recipientId: 'all' }, { ...input, channel: 'email' }, { ...input, channel: 'push' }, { ...input, type: 'unknown' }, { ...input, title: ' ' }, { ...input, body: '' }, { ...input, recipients: [recipientId] }, { ...input, title: 'a'.repeat(201) }])('rejects unsupported or invalid payload %j', async value => {
    const fetcher = backend(); expect(adminNotificationInputSchema.safeParse(value).success).toBe(false); expect((await handleAdminNotificationCreate(request(value), base)).status).toBe(422); expect(fetcher).not.toHaveBeenCalled();
  });
  it('has no global sent-history and rejects query parameters', async () => {
    backend(); expect((await handleAdminNotificationCreate(request(undefined, { method: 'GET' }), base)).status).toBe(405);
    expect((await handleAdminNotificationCreate(request(input, { query: '?recipientId=other' }), base)).status).toBe(422);
  });
  it('checks recipient existence and does not send to a missing or mismatched account', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }));
    expect((await handleAdminNotificationCreate(request(), base)).status).toBe(404); expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it.each([[400,422],[401,503],[403,403],[429,429],[500,503],[503,503]])('normalizes Backend%d as%d without reporting success', async (status, expected) => {
    backend(raw, status); expect((await handleAdminNotificationCreate(request(), base)).status).toBe(expected);
  });
  it.each([{ ...raw, recipientId: adminId }, { ...raw, type: 'payment_completed' }, { ...raw, subject: 'Unexpected' }, { ...raw, channel: 'email' }, { ...raw, createdAt: 'bad' }])('rejects an inconsistent response', async value => {
    backend(value); expect((await handleAdminNotificationCreate(request(), base)).status).toBe(503);
  });
  it('handles unreachable Notification or Mongo failures without retry or mock success', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network unavailable'));
    expect((await handleAdminNotificationCreate(request(), base)).status).toBe(503); expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects concurrent writes from the same Admin and releases the lock after completion', async () => {
    let release!: (value: Response) => void;
    const held = new Promise<Response>(resolve => { release = resolve; });
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => String(url).includes('/admin/users/') ? Response.json({ success: true, data: { id: recipientId } }) : held);
    const first = handleAdminNotificationCreate(request(), base);
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect((await handleAdminNotificationCreate(request(), base)).status).toBe(409);
    release(Response.json({ success: true, data: raw }, { status: 201 })); expect((await first).status).toBe(201);
  });
});
describe('Admin personal notifications share existing Candidate/Recruiter transport', () => {
  function personal(path = '', method = 'GET') { return new Request('http://localhost:3100/api/bff/notifications'+path, { method, headers: { cookie: 'access_token=unit-access', Origin: 'http://localhost:3100', 'X-CSRF-Token': csrfTokenFor({ access: 'unit-access' }) } }); }
  it('lists only the authenticated Admin mailbox with exact pagination and count', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true, data: { items: [{ ...raw, recipientId: adminId }], totalItems: 1, totalPages: 1, currentPage: 0, unreadCount: 1 } }));
    const response = await handleNotifications(personal('?page=1&pageSize=10'), base); expect(response.status).toBe(200); expect((await response.json()).unreadCount).toBe(1);
  });
  it('does not expose a foreign mailbox even if an upstream returns the wrong recipient', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true, data: { items: [raw], totalItems: 1, totalPages: 1, currentPage: 0, unreadCount: 1 } }));
    expect((await handleNotifications(personal(), base)).status).toBe(503);
  });
  it('supports ADMIN unread count and read-all without accepting a recipient parameter', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ success: true, data: { unreadCount: 3, markedCount: 3 } }));
    expect(await (await handleNotifications(personal('/unread-count'), base)).json()).toEqual({ count: 3 });
    expect((await handleNotifications(personal('/read-all', 'POST'), base)).status).toBe(204); expect(fetcher.mock.calls[1][1]?.method).toBe('PATCH');
    expect((await handleNotifications(personal('?recipientId='+recipientId), base)).status).toBe(422);
  });
  it('validates ownership for an individual read and propagates foreign404', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ success: true, data: { ...raw, recipientId: adminId, read: true } }));
    expect((await handleNotifications(personal('/test-notification/read','PATCH'), base)).status).toBe(200);
    fetcher.mockResolvedValueOnce(new Response(null,{status:404})); expect((await handleNotifications(personal('/foreign/read','PATCH'), base)).status).toBe(404);
    fetcher.mockResolvedValueOnce(Response.json({success:true,data:raw})); expect((await handleNotifications(personal('/test-notification/read','PATCH'), base)).status).toBe(503);
  });
  it('rejects injected notification IDs and reports unavailable sources without zero fallback', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('service down'));
    expect((await handleNotifications(personal('/bad%2fid/read','PATCH'), base)).status).toBe(422); expect(fetcher).not.toHaveBeenCalled();
    expect((await handleNotifications(personal('/unread-count'), base)).status).toBe(503);
  });
});
