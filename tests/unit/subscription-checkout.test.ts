import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleCurrentSubscription, handleSubscriptionOrder } from '@/server/bff/recruiter/subscription-checkout';
import { handleVnpayReturnWebhook } from '@/server/bff/recruiter/vnpay-return';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import subscription from '../../contracts/examples/current-subscription.json';
import order from '../../contracts/examples/subscription-order.json';

const gateway = 'https://gateway.test/api/v1';
const token = 'checkout-test-access';
const userId = '00000000-0000-4000-8000-000000000003';
function request(path = '/subscriptions/me') {
    return new Request(`https://web.test/api/bff${path}`, { headers: { Cookie: `access_token=${token}` } });
}
function network(role = 'RECRUITER', status = 200) {
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
        if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: { id: userId, email: 'checkout@example.test', displayName: 'Nhà tuyển dụng kiểm thử', status: 'ACTIVE', roles: [role] } } });
        expect(String(url)).toBe(`${gateway}/subscriptions/me`);
        expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer ${token}`);
        return Response.json(status === 200 ? subscription : { error: { message: 'SQL private error' } }, { status });
    });
}
afterEach(() => vi.restoreAllMocks());

describe('current subscription', () => {
    it('loads the authenticated subscription through the configured gateway without caching', async () => {
        network();
        const response = await handleCurrentSubscription(request(), gateway);
        expect(await response.json()).toEqual(subscription);
        expect(response.headers.get('Cache-Control')).toContain('no-store');
    });
    it('requires a recruiter session', async () => {
        expect((await handleCurrentSubscription(new Request('https://web.test/api/bff/subscriptions/me'), gateway)).status).toBe(401);
        network('CANDIDATE');
        expect((await handleCurrentSubscription(request(), gateway)).status).toBe(403);
    });
    it('preserves auth errors and hides technical failures', async () => {
        for (const status of [401, 403, 500]) {
            const fetcher = network('RECRUITER', status);
            const response = await handleCurrentSubscription(request(), gateway);
            expect(response.status).toBe(status === 500 ? 503 : status);
            expect(await response.text()).not.toContain('SQL');
            fetcher.mockRestore();
        }
    });
    it('supports mock subscription and empty/error states', async () => {
        network();
        expect(await (await handleCurrentSubscription(request())).json()).toEqual(subscription);
        expect(await (await handleCurrentSubscription(new Request(request(), { headers: { Cookie: `access_token=${token}`, 'x-mock-scenario': 'empty' } }))).json()).toEqual({});
        expect((await handleCurrentSubscription(new Request(request(), { headers: { Cookie: `access_token=${token}`, 'x-mock-scenario': 'error' } }))).status).toBe(503);
    });
});

const key = '00000000-0000-4000-8000-000000095001';
function input(method?: 'VNPAY' | 'MOMO' | 'ZALOPAY') {
    return { itemType: 'SUBSCRIPTION', itemId: order.itemId, ...(method ? { paymentMethod: method } : {}), returnUrl: `https://web.test/recruiter/billing/result?checkout=${key}&result=return`, cancelUrl: `https://web.test/recruiter/billing/result?checkout=${key}&result=cancel` };
}
function write(path = '/orders', body: unknown = input(), extra: Record<string, string> = {}) {
    return new Request(`https://web.test/api/bff${path}`, { method: 'POST', body: JSON.stringify(body), headers: { Cookie: `access_token=${token}`, Origin: 'https://web.test', 'Content-Type': 'application/json', 'X-CSRF-Token': csrfTokenFor({ access: token }), 'Idempotency-Key': key, ...extra } });
}
function paymentNetwork(status = 201, payload: unknown = order) {
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
        if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: { id: userId, email: 'checkout@example.test', displayName: 'Kiểm thử', status: 'ACTIVE', roles: ['RECRUITER'] } } });
        expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer ${token}`);
        return Response.json(payload, { status });
    });
}

describe('payment order integration', () => {
    it.each([
        [502, { error: { code: 'PAYMENT_GATEWAY_ERROR', message: 'private gateway error' } }, 'PAYMENT_GATEWAY_ERROR'],
        [502, { error: { code: 'INTERNAL_ERROR' } }, 'SERVICE_UNAVAILABLE'],
        [504, { error: { code: 'PAYMENT_GATEWAY_ERROR' } }, 'SERVICE_UNAVAILABLE'],
    ] as const)('distinguishes a rejected creation from uncertain upstream status %s', async (status, body, code) => {
        const fetcher = paymentNetwork(status, body);
        const response = await handleSubscriptionOrder(write(), gateway);
        expect(response.status).toBe(503);
        expect((await response.json()).error.code).toBe(code);
        expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
    });

    it('does not treat a cancellation gateway error as a rejected creation', async () => {
        paymentNetwork(502, { error: { code: 'PAYMENT_GATEWAY_ERROR' } });
        const response = await handleSubscriptionOrder(write(`/orders/${order.orderId}/cancel`, {}), gateway);
        expect((await response.json()).error.code).toBe('SERVICE_UNAVAILABLE');
    });

    it('mocks an explicitly rejected creation without creating an order', async () => {
        network();
        const response = await handleSubscriptionOrder(write('/orders', input('ZALOPAY'), { 'x-mock-scenario': 'payment-rejected' }));
        expect((await response.json()).error.code).toBe('PAYMENT_GATEWAY_ERROR');
    });
    it.each([undefined, 'VNPAY', 'MOMO', 'ZALOPAY'] as const)('creates once with server pricing and method %s', async method => {
        const fetcher = paymentNetwork();
        const response = await handleSubscriptionOrder(write('/orders', input(method)), gateway);
        expect(response.status).toBe(201);
        const writes = fetcher.mock.calls.filter(([, init]) => init?.method === 'POST');
        expect(writes).toHaveLength(1);
        expect(String(writes[0][0])).toBe(`${gateway}/orders`);
        expect(new Headers(writes[0][1]?.headers).get('Idempotency-Key')).toBe(key);
        expect(JSON.parse(String(writes[0][1]?.body))).toEqual(input(method));
        expect(String(writes[0][1]?.body)).not.toContain('amount');
        expect((await response.json()).status).toBe('PENDING');
    });

    it('blocks missing CSRF, cross-origin callbacks, arbitrary amounts and missing idempotency keys', async () => {
        const fetcher = paymentNetwork();
        for (const req of [write('/orders', input(), { 'X-CSRF-Token': '' }), write('/orders', input(), { Origin: 'https://evil.test' })]) expect((await handleSubscriptionOrder(req, gateway)).status).toBe(403);
        for (const req of [write('/orders', { ...input(), amount: 1 }), write('/orders', { ...input(), returnUrl: 'https://evil.test' }), write('/orders', input(), { 'Idempotency-Key': '' })]) expect((await handleSubscriptionOrder(req, gateway)).status).toBe(422);
        expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
    });

    it('validates callback origin against the checked browser host when Next uses an internal hostname', async () => {
        paymentNetwork();
        const req = new Request('https://internal.test/api/bff/orders', { method: 'POST', body: JSON.stringify(input()), headers: { Cookie: `access_token=${token}`, Host: 'web.test', Origin: 'https://web.test', 'Content-Type': 'application/json', 'X-CSRF-Token': csrfTokenFor({ access: token }), 'Idempotency-Key': key } });
        expect((await handleSubscriptionOrder(req, gateway)).status).toBe(201);
    });

    it('checks status using the documented endpoint, rejects mismatched IDs and never retries a write', async () => {
        const fetcher = paymentNetwork(200, { orderId: order.orderId, status: 'PAID' });
        expect(await (await handleSubscriptionOrder(request(`/orders/${order.orderId}/status`), gateway)).json()).toEqual({ orderId: order.orderId, status: 'PAID' });
        expect(String(fetcher.mock.calls.at(-1)?.[0])).toBe(`${gateway}/orders/${order.orderId}/status`);
        fetcher.mockRestore();
        for (const status of [400, 401, 403, 404, 409, 500]) {
            const fetcher = paymentNetwork(status, { error: { message: 'SQL private error' } });
            const response = await handleSubscriptionOrder(write(), gateway);
            expect(response.status).toBe(status === 500 ? 503 : status);
            expect(await response.text()).not.toContain('SQL');
            expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
            fetcher.mockRestore();
        }
        paymentNetwork(200, { orderId: key, status: 'PAID' });
        expect((await handleSubscriptionOrder(request(`/orders/${order.orderId}/status`), gateway)).status).toBe(503);
    });

    it('mocks idempotency, pending → paid activation, ownership and cancellation', async () => {
        network();
        const first = await (await handleSubscriptionOrder(write())).json();
        const duplicate = await (await handleSubscriptionOrder(write())).json();
        expect(duplicate.orderId).toBe(first.orderId);
        expect((await (await handleCurrentSubscription(request())).json()).plan.code).toBe('FREE');
        for (let i = 0; i < 3; i++) {
            const status = await (await handleSubscriptionOrder(request(`/orders/${first.orderId}/status`))).json();
            expect(status.status).toBe(i === 2 ? 'PAID' : 'PENDING');
        }
        expect((await (await handleCurrentSubscription(request())).json()).plan.code).toBe('BASIC');
        expect((await handleSubscriptionOrder(write(`/orders/${first.orderId}/cancel`, {}))).status).toBe(400);
        const cancelKey = '00000000-0000-4000-8000-000000095002';
        const cancelInput = JSON.parse(JSON.stringify(input()).replaceAll(key, cancelKey));
        const second = await (await handleSubscriptionOrder(write('/orders', cancelInput, { 'Idempotency-Key': cancelKey }))).json();
        expect((await (await handleSubscriptionOrder(write(`/orders/${second.orderId}/cancel`, {}))).json()).status).toBe('CANCELLED');
        expect((await (await handleSubscriptionOrder(request(`/orders/${second.orderId}/status`))).json()).status).toBe('CANCELLED');
    });

    it('denies another recruiter access to a mock order', async () => {
        const fetcher = paymentNetwork();
        const purchase = await (await handleSubscriptionOrder(write())).json();
        fetcher.mockImplementation(async () => Response.json({ success: true, data: { profile: { id: '00000000-0000-4000-8000-000000000004', email: 'other@example.test', displayName: 'Recruiter khác', status: 'ACTIVE', roles: ['RECRUITER'] } } }));
        expect((await handleSubscriptionOrder(request(`/orders/${purchase.orderId}/status`))).status).toBe(403);
        expect((await handleSubscriptionOrder(write(`/orders/${purchase.orderId}/cancel`, {}))).status).toBe(403);
    });
});

describe('vnpay return webhook forwarding', () => {
    const validQuery = '?vnp_Amount=49900000&vnp_OrderInfo=Thanh+toan+goi+Basic&vnp_ResponseCode=00&vnp_TransactionStatus=00&vnp_TxnRef=1795737600001&vnp_SecureHash=validhash';

    it('forwards raw vnp_* query string without cookies and handles gateway responses', async () => {
        const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
            if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: { id: userId, email: 'checkout@example.test', displayName: 'Kiểm thử', status: 'ACTIVE', roles: ['RECRUITER'] } } });
            expect(String(url)).toBe(`${gateway}/webhooks/vnpay/return${validQuery}`);
            expect(init?.method).toBe('GET');
            expect(new Headers(init?.headers).has('Cookie')).toBe(false);
            expect(new Headers(init?.headers).has('Authorization')).toBe(false);
            return Response.json({ RspCode: '00', Message: 'Confirm Success', orderId: order.orderId, status: 'PAID' });
        });
        const response = await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return${validQuery}`), gateway);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ processed: true, orderId: order.orderId, status: 'PAID' });

        fetcher.mockImplementation(async url => String(url).endsWith('/auth/me')
            ? Response.json({ success: true, data: { profile: { id: userId, email: 'checkout@example.test', displayName: 'Kiểm thử', status: 'ACTIVE', roles: ['RECRUITER'] } } })
            : new Response(null, { status: 200 }));
        expect(await (await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return${validQuery}`), gateway)).json()).toEqual({ processed: true });

        fetcher.mockImplementation(async url => String(url).endsWith('/auth/me')
            ? Response.json({ success: true, data: { profile: { id: userId, email: 'checkout@example.test', displayName: 'Kiểm thử', status: 'ACTIVE', roles: ['RECRUITER'] } } })
            : Response.json({ RspCode: '97', Message: 'Invalid signature' }));
        expect(await (await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return${validQuery}`), gateway)).json()).toEqual({ processed: false });
    });

    it('rejects non-GET, unauthenticated, non-recruiter and invalid query parameters', async () => {
        expect((await handleVnpayReturnWebhook(new Request(`https://web.test/api/bff/webhooks/vnpay/return${validQuery}`, { method: 'POST', headers: { Cookie: `access_token=${token}` } }), gateway)).status).toBe(405);
        expect((await handleVnpayReturnWebhook(new Request(`https://web.test/api/bff/webhooks/vnpay/return${validQuery}`), gateway)).status).toBe(401);
        network('CANDIDATE');
        expect((await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return${validQuery}`), gateway)).status).toBe(403);
        network('RECRUITER');
        for (const bad of ['', '?vnp_TxnRef=123', '?checkout=abc&vnp_TxnRef=123&vnp_SecureHash=sig', '?vnp_TxnRef=123&vnp_TxnRef=456&vnp_SecureHash=sig']) {
            expect((await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return${bad}`), gateway)).status).toBe(422);
        }
    });

    it('maps upstream 400/404/500 safely without leaking internal messages', async () => {
        for (const [status, expected] of [[400, 400], [404, 404], [500, 503]] as const) {
            const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => String(url).endsWith('/auth/me')
                ? Response.json({ success: true, data: { profile: { id: userId, email: 'checkout@example.test', displayName: 'Kiểm thử', status: 'ACTIVE', roles: ['RECRUITER'] } } })
                : Response.json({ message: 'SQL leak secret' }, { status }));
            const res = await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return${validQuery}`), gateway);
            expect(res.status).toBe(expected);
            expect(await res.text()).not.toContain('SQL');
            fetcher.mockRestore();
        }
    });

    it('updates mock order to PAID/CANCELLED/FAILED, validates signature and enforces ownership', async () => {
        network();
        const vnpayKey = '00000000-0000-4000-8000-000000095004';
        const vnpayInput = JSON.parse(JSON.stringify(input('VNPAY')).replaceAll(key, vnpayKey));
        const created = await (await handleSubscriptionOrder(write('/orders', vnpayInput, { 'Idempotency-Key': vnpayKey }))).json();
        const invalidRes = await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return?vnp_TxnRef=${created.orderCode}&vnp_ResponseCode=00&vnp_SecureHash=invalid`));
        expect(invalidRes.status).toBe(400);
        expect((await (await handleSubscriptionOrder(request(`/orders/${created.orderId}/status`))).json()).status).toBe('PENDING');

        const paidRes = await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return?vnp_TxnRef=${created.orderCode}&vnp_ResponseCode=00&vnp_TransactionStatus=00&vnp_SecureHash=validhash`));
        expect(paidRes.status).toBe(200);
        expect(await paidRes.json()).toEqual({ processed: true, orderId: created.orderId, status: 'PAID' });
        expect((await (await handleCurrentSubscription(request())).json()).plan.code).toBe('BASIC');

        const cancelKey = '00000000-0000-4000-8000-000000095003';
        const cancelInput = JSON.parse(JSON.stringify(input('VNPAY')).replaceAll(key, cancelKey));
        const second = await (await handleSubscriptionOrder(write('/orders', cancelInput, { 'Idempotency-Key': cancelKey }))).json();
        const cancelRes = await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return?vnp_TxnRef=${second.orderCode}&vnp_ResponseCode=24&vnp_SecureHash=validhash`));
        expect(await cancelRes.json()).toEqual({ processed: true, orderId: second.orderId, status: 'CANCELLED' });

        vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ success: true, data: { profile: { id: '00000000-0000-4000-8000-000000000004', email: 'other@example.test', displayName: 'Recruiter khác', status: 'ACTIVE', roles: ['RECRUITER'] } } }));
        expect((await handleVnpayReturnWebhook(request(`/webhooks/vnpay/return?vnp_TxnRef=${second.orderCode}&vnp_ResponseCode=00&vnp_SecureHash=validhash`))).status).toBe(403);
    });
});
