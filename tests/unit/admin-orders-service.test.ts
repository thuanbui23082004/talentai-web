import { afterEach, expect, test, vi } from 'vitest';
import { handleAdminOrders, isAdminOrdersRequest } from '@/server/bff/admin/orders-service';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import { orderStatuses, refundStatuses } from '@/features/admin/schemas/orders';
const base = 'http://gateway.test/api/v1';
const order = { orderId: '10000000-0000-4000-8000-000000000010', orderCode: 1795600000000, userId: '10000000-0000-4000-8000-000000000011', itemType: 'SUBSCRIPTION', itemId: 'demo-plan', paymentProvider: 'VIETQR', amount: 100000, currency: 'VND', description: null, status: 'PAID', createdAt: '2026-11-26T10:00:00Z', paymentUrl: 'https://private.example/pay', qrCodeUrl: 'private-qr' };
const refund = { refundId: '10000000-0000-4000-8000-000000000021', orderId: order.orderId, orderCode: order.orderCode, userId: order.userId, initiatedBy: null, amount: 100000, currency: 'VND', provider: 'VIETQR', providerRefundId: null, reason: 'Test refund', source: 'ADMIN_API', status: 'MANUAL_REQUIRED', createdAt: order.createdAt, updatedAt: null, rawResponse: 'private-provider-payload' };
const paged = (content: unknown[], number = 0) => ({ content, number, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0 });
function request(path = '', method = 'GET', body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost/api/bff/admin/orders${path}`, { method, headers: { cookie: 'access_token=orders-test', ...(method === 'POST' ? { origin: 'http://localhost', 'x-csrf-token': csrfTokenFor({ access: 'orders-test' }) } : {}), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
function network(role = 'ADMIN', respond?: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  vi.stubEnv('ADMIN_DATA_MODE', 'real');
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: { id: order.userId, email: 'admin@example.test', displayName: 'Admin', status: 'ACTIVE', roles: [role] } } });
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer orders-test');
    return respond?.(String(url), init) ?? Response.json(paged([order]));
  });
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });
test('maps paged orders and only validated filters through the gateway', async () => {
  const fetch = network();
  const result = await handleAdminOrders(request('?page=2&pageSize=20&status=PAID&provider=MOMO'), base);
  expect(result.status).toBe(200);
  expect(await result.json()).toMatchObject({ items: [{ id: order.orderId, orderCode: '1795600000000', status: 'PAID', provider: 'VIETQR' }], meta: { page: 1 } });
  expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('/admin/orders?page=1&size=20&sort=createdAt%2Cdesc&status=PAID&provider=MOMO');
  const vnpay = await handleAdminOrders(request('?provider=VNPAY'), base);
  expect(vnpay.status).toBe(200);
  expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('provider=VNPAY');
});
test.each(orderStatuses)('validates list, filter and detail for order status %s', async status => {
  const fetch = network('ADMIN', url => Response.json(url.includes('?') ? paged([{ ...order, status }]) : { ...order, status }));
  const result = await handleAdminOrders(request('?status=' + status), base);
  expect(result.status).toBe(200);
  expect((await result.json()).items[0].status).toBe(status);
  expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('status=' + status);
  const detail = await handleAdminOrders(request('/' + order.orderId), base);
  const body = await detail.json();
  expect(body.status).toBe(status); expect(JSON.stringify(body)).not.toContain('private');
});
test.each(refundStatuses)('maps/filter refund status %s and null/unsafe fields', async status => {
  const fetch = network('ADMIN', () => Response.json(paged([{ ...refund, status }], 1)));
  const result = await handleAdminOrders(request('/refunds?page=2&status=' + status + '&sort=oldest'), base);
  expect(result.status).toBe(200);
  const body = await result.json();
  expect(body).toMatchObject({ items: [{ id: refund.refundId, orderCode: String(order.orderCode), status }], meta: { page: 2 } });
  expect(body.items[0].initiatedBy).toBeUndefined(); expect(body.items[0].providerRefundId).toBeUndefined();
  expect(JSON.stringify(body)).not.toContain('private');
  expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('sort=createdAt%2Casc&status=' + status);
});
test.each(['refunds', 'transactions'])('reads and handles empty %s for an order', async action => {
  network('ADMIN', url => { expect(url).toBe(`${base}/${action === 'refunds' ? 'admin/' : ''}orders/${order.orderId}/${action}`); return Response.json([]); });
  const result = await handleAdminOrders(request(`/${order.orderId}/${action}`), base);
  expect(result.status).toBe(200); expect(await result.json()).toEqual([]);
});
test('maps actual refund history and validates target order', async () => {
  network('ADMIN', () => Response.json([refund]));
  expect(await (await handleAdminOrders(request(`/${order.orderId}/refunds`), base)).json()).toMatchObject([{ id: refund.refundId }]);
  expect((await handleAdminOrders(request('/10000000-0000-4000-8000-000000000099/refunds'), base)).status).toBe(503);
});
test('transactions strip raw provider payloads and nullable references', async () => {
  network('ADMIN', () => Response.json([{ id: refund.refundId, orderId: order.orderId, provider: 'VIETQR', providerTxnId: null, providerOrderId: 'test-order', amount: 100000, currency: 'VND', status: 'REFUNDED', createdAt: order.createdAt, rawResponse: 'private-secret' }]));
  const result = await handleAdminOrders(request(`/${order.orderId}/transactions`), base);
  expect(result.status).toBe(200);
  const body = await result.json(); expect(body[0].status).toBe('REFUNDED'); expect(JSON.stringify(body)).not.toContain('private');
});
test('reads backend statistics without inventing statuses or totals', async () => {
  network('ADMIN', url => { expect(url).toBe(base + '/admin/orders/statistics'); return Response.json({ totalRevenue: 100000, totalOrders: 3, paidOrders: 1, pendingOrders: 0, cancelledOrders: 0, failedOrders: 0, refundedOrders: 1, refundPendingOrders: 1, revenueByProvider: { VIETQR: 100000 } }); });
  expect((await handleAdminOrders(request('/statistics'), base)).status).toBe(200);
});
test.each(['CANDIDATE', 'RECRUITER'])('rejects %s for all admin reads and writes before forwarding', async role => {
  const fetch = network(role);
  for (const suffix of ['', '/refunds', '/statistics', `/${order.orderId}`, `/${order.orderId}/refunds`, `/${order.orderId}/transactions`]) expect((await handleAdminOrders(request(suffix), base)).status).toBe(403);
  for (const suffix of ['refund', 'refund/complete-manual', 'cancel']) expect((await handleAdminOrders(request(`/${order.orderId}/${suffix}`, 'POST', { reason: 'test' }), base)).status).toBe(403);
  expect(fetch.mock.calls.every(([url]) => String(url).endsWith('/auth/me'))).toBe(true);
});
test('rejects absent sessions', async () => {
  vi.stubEnv('ADMIN_DATA_MODE', 'real');
  expect((await handleAdminOrders(new Request('http://localhost/api/bff/admin/orders'), base)).status).toBe(401);
});
test.each(['?page=0', '?status=PROCESSING', '?q=unsupported', '?sort=amount,desc', '/refunds?status=PROCESSING', '/refunds?provider=MOMO', '/bad-id/refunds'])('rejects unsupported filter or ID %s', async suffix => {
  const fetch = network(); expect((await handleAdminOrders(request(suffix), base)).status).toBe(422); expect(fetch.mock.calls).toHaveLength(1);
});
test.each(['refund', 'refund/complete-manual', 'cancel'])('rejects missing CSRF and cross origin for %s', async action => {
  const fetch = network();
  expect((await handleAdminOrders(request(`/${order.orderId}/${action}`, 'POST', {}, { 'x-csrf-token': '' }), base)).status).toBe(403);
  expect((await handleAdminOrders(request(`/${order.orderId}/${action}`, 'POST', {}, { origin: 'https://attacker.test' }), base)).status).toBe(403);
  expect(fetch.mock.calls).toHaveLength(2);
});
test('refund POST sends validated DTO once and distinguishes manual pending from completed', async () => {
  const fetch = network('ADMIN', (url, init) => {
    expect(url).toBe(`${base}/admin/orders/${order.orderId}/refund`); expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ reason: 'Test reason', amount: 100000 }); return Response.json(refund);
  });
  const response = await handleAdminOrders(request(`/${order.orderId}/refund`, 'POST', { reason: ' Test reason ', amount: 100000 }), base);
  expect(response.status).toBe(200); expect((await response.json()).status).toBe('MANUAL_REQUIRED'); expect(fetch.mock.calls).toHaveLength(2);
});
test('manual confirmation requires provider reference and maps actual backend COMPLETED response', async () => {
  network('ADMIN', (url, init) => { expect(url.endsWith('/refund/complete-manual')).toBe(true); expect(JSON.parse(String(init?.body))).toEqual({ providerRefundId: 'TEST-REF', note: 'Test note' }); return Response.json({ ...refund, status: 'COMPLETED', providerRefundId: 'TEST-REF' }); });
  const response = await handleAdminOrders(request(`/${order.orderId}/refund/complete-manual`, 'POST', { providerRefundId: ' TEST-REF ', note: 'Test note' }), base);
  expect(response.status).toBe(200); expect((await response.json()).status).toBe('COMPLETED');
});
test('cancel uses verified owner/admin endpoint and sends no invented reason', async () => {
  network('ADMIN', (url, init) => { expect(url).toBe(`${base}/orders/${order.orderId}/cancel`); expect(init?.body).toBeUndefined(); return Response.json({ ...order, status: 'CANCELLED' }); });
  const response = await handleAdminOrders(request(`/${order.orderId}/cancel`, 'POST'), base);
  expect(response.status).toBe(200); expect((await response.json()).status).toBe('CANCELLED');
});
test.each([['refund', {}], ['refund', { reason: ' ' }], ['refund', { reason: 'x'.repeat(501) }], ['refund', { reason: 'test', amount: 0 }], ['refund', { reason: 'test', userId: order.userId }], ['refund/complete-manual', {}], ['refund/complete-manual', { providerRefundId: ' ' }], ['refund/complete-manual', { providerRefundId: 'x'.repeat(151) }], ['cancel', { reason: 'Not supported by controller' }]] as const)('rejects malformed %s body %#', async (action, body) => {
  const fetch = network(); expect((await handleAdminOrders(request(`/${order.orderId}/${action}`, 'POST', body), base)).status).toBe(422); expect(fetch.mock.calls).toHaveLength(1);
});
test.each([[400, 'INVALID_ORDER_STATE', 409], [400, 'REFUND_AMOUNT_MISMATCH', 422], [502, 'PAYMENT_GATEWAY_ERROR', 503], [404, 'ORDER_NOT_FOUND', 404], [429, 'TOO_MANY_REQUESTS', 429]] as const)('normalizes %s/%s to %s, without raw error or retry', async (status, code, expected) => {
  const fetch = network('ADMIN', () => Response.json({ error: { code, message: 'private-provider-secret' } }, { status }));
  const response = await handleAdminOrders(request(`/${order.orderId}/refund`, 'POST', { reason: 'Test' }), base);
  expect(response.status).toBe(expected); expect(await response.text()).not.toContain('private'); expect(fetch.mock.calls).toHaveLength(2);
});
test('blocks concurrent writes on the same order across actions and releases after completion', async () => {
  let release!: (response: Response) => void, started!: () => void;
  const entered = new Promise<void>(resolve => { started = resolve; });
  network('ADMIN', () => { started(); return new Promise<Response>(resolve => { release = resolve; }); });
  const first = handleAdminOrders(request(`/${order.orderId}/refund`, 'POST', { reason: 'Test' }), base);
  await entered;
  expect((await handleAdminOrders(request(`/${order.orderId}/cancel`, 'POST'), base)).status).toBe(409);
  release(Response.json(refund)); expect((await first).status).toBe(200);
  vi.restoreAllMocks(); network('ADMIN', () => Response.json({ ...order, status: 'CANCELLED' }));
  expect((await handleAdminOrders(request(`/${order.orderId}/cancel`, 'POST'), base)).status).toBe(200);
});
test('fails closed for unknown backend status and disabled real mode; no mock fallback', async () => {
  const fetch = network('ADMIN', () => Response.json(paged([{ ...order, status: 'NEW_UNKNOWN_STATUS' }])));
  expect((await handleAdminOrders(request(), base)).status).toBe(503);
  vi.stubEnv('ADMIN_DATA_MODE', 'mock'); expect((await handleAdminOrders(request('/refunds'), base)).status).toBe(503); expect(fetch.mock.calls).toHaveLength(3);
});
test('does not confuse literal refunds/statistics paths with UUID detail or accept wrong methods', async () => {
  expect(isAdminOrdersRequest(request('/refunds'))).toBe(true); expect(isAdminOrdersRequest(request('/statistics'))).toBe(true);
  expect((await handleAdminOrders(request('', 'POST'), base)).status).toBe(405);
  expect((await handleAdminOrders(request(`/${order.orderId}/refund`), base)).status).toBe(405);
});
