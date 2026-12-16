import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { paymentApi } from '@/features/recruiter-services/services/payment-api';
import { reconcileCheckout } from '@/features/recruiter-services/services/reconcile-checkout';
import { recoverCheckout } from '@/features/recruiter-services/services/checkout-order';
import { checkoutAttempt, discardRejectedCheckout, readCheckoutAttempt, rememberCheckout } from '@/features/recruiter-services/checkout-storage';
import { isRejectedCheckout, paymentErrorMessage } from '@/features/recruiter-services/payment-presentation';
import { ApiError } from '@/lib/api/errors';
import { paymentHistoryExample } from '@/mocks/fixtures/payment-history';

const order = paymentHistoryExample.items[0];
beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value), removeItem: (key: string) => data.delete(key) });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it('allows another method after confirmed rejection, but preserves an uncertain checkout', () => {
    const attempt = checkoutAttempt(order.itemId, 'ZALOPAY');
    for (const error of [new Error('network'), new ApiError('timeout', 503, 'SERVICE_UNAVAILABLE'), new ApiError('proxy', 502)]) {
        expect(isRejectedCheckout(error)).toBe(false);
        expect(readCheckoutAttempt()?.key).toBe(attempt.key);
    }
    const rejection = new ApiError('private error', 503, 'PAYMENT_GATEWAY_ERROR');
    expect(isRejectedCheckout(rejection)).toBe(true);
    expect(paymentErrorMessage(rejection)).toContain('chọn phương thức khác');
    expect(paymentErrorMessage(rejection)).not.toContain('private');
    discardRejectedCheckout();
    expect(readCheckoutAttempt()).toBeUndefined();
    expect(checkoutAttempt(order.itemId, 'MOMO').key).not.toBe(attempt.key);
});
it('never discards a known order even when asked to release a rejected checkout', () => {
    const attempt = { ...checkoutAttempt(order.itemId, 'ZALOPAY'), orderId: order.orderId };
    rememberCheckout(attempt);
    discardRejectedCheckout();
    expect(readCheckoutAttempt()).toEqual(attempt);
});
it.each(['CANCELLED', 'FAILED', 'EXPIRED', 'REFUNDED'] as const)('releases a known %s order before creating a new checkout', async status => {
    const attempt = checkoutAttempt(order.itemId, 'MOMO');
    rememberCheckout({ ...attempt, orderId: order.orderId });
    vi.spyOn(paymentApi, 'status').mockResolvedValue({ orderId: order.orderId, status });
    expect(await reconcileCheckout(readCheckoutAttempt()!)).toBeUndefined();
    expect(readCheckoutAttempt()?.finished).toBe(true);
    expect(checkoutAttempt(order.itemId, 'ZALOPAY').key).not.toBe(attempt.key);
});
it('keeps an unknown order unresolved without looking up matching history or creating an order', async () => {
    const attempt = checkoutAttempt(order.itemId, 'ZALOPAY');
    const history = vi.spyOn(paymentApi, 'history').mockResolvedValue({ ...paymentHistoryExample, items: [{ ...order, paymentProvider: 'ZALOPAY', status: 'CANCELLED' }] });
    const create = vi.spyOn(paymentApi, 'create');
    const status = vi.spyOn(paymentApi, 'status');

    expect(await reconcileCheckout(attempt)).toEqual(attempt);
    expect(readCheckoutAttempt()).toEqual(attempt);
    expect(history).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(status).not.toHaveBeenCalled();
    expect(() => checkoutAttempt(order.itemId, 'MOMO')).toThrow('CHECKOUT_IN_PROGRESS');
});

it.each(['VNPAY', 'MOMO', 'ZALOPAY'] as const)('recovers %s with the original key, then reads fresh status before releasing a cancelled order', async method => {
    const attempt = checkoutAttempt(order.itemId, method);
    const create = vi.spyOn(paymentApi, 'create').mockResolvedValue({ ...order, status: 'PENDING', orderCode: 1795737600099 });
    const status = vi.spyOn(paymentApi, 'status').mockImplementation(async id => {
        expect(readCheckoutAttempt()).toEqual({ ...attempt, orderId: id, orderCode: 1795737600099 });
        return { orderId: id, status: 'CANCELLED' };
    });

    expect(await recoverCheckout(attempt, 'https://web.test')).toBeUndefined();
    expect(create).toHaveBeenCalledExactlyOnceWith({
        itemType: 'SUBSCRIPTION', itemId: attempt.planId,
        paymentMethod: method,
        returnUrl: `https://web.test/recruiter/billing/result?checkout=${attempt.key}&result=return`,
        cancelUrl: `https://web.test/recruiter/billing/result?checkout=${attempt.key}&result=cancel`,
    }, attempt.key);
    expect(status).toHaveBeenCalledExactlyOnceWith(order.orderId, undefined);
    expect(readCheckoutAttempt()).toMatchObject({ key: attempt.key, orderId: order.orderId, orderCode: 1795737600099, finished: true });
    expect(checkoutAttempt(order.itemId, 'MOMO').key).not.toBe(attempt.key);
});

it('keeps a recovered paid order for subscription activation instead of allowing another checkout', async () => {
    const attempt = checkoutAttempt(order.itemId, 'MOMO');
    vi.spyOn(paymentApi, 'create').mockResolvedValue({ ...order, status: 'PENDING' });
    vi.spyOn(paymentApi, 'status').mockResolvedValue({ orderId: order.orderId, status: 'PAID' });

    expect(await recoverCheckout(attempt, 'https://web.test')).toEqual({ ...attempt, orderId: order.orderId });
    expect(readCheckoutAttempt()?.finished).not.toBe(true);
    expect(() => checkoutAttempt(order.itemId, 'ZALOPAY')).toThrow('CHECKOUT_IN_PROGRESS');
});

it('preserves the key after a failed replay without querying history or status', async () => {
    const attempt = checkoutAttempt(order.itemId, 'MOMO');
    vi.spyOn(paymentApi, 'create').mockRejectedValue(new Error('offline'));
    const status = vi.spyOn(paymentApi, 'status');
    const history = vi.spyOn(paymentApi, 'history');

    await expect(recoverCheckout(attempt, 'https://web.test')).rejects.toThrow('offline');
    expect(readCheckoutAttempt()).toEqual(attempt);
    expect(status).not.toHaveBeenCalled();
    expect(history).not.toHaveBeenCalled();
});

it('retains the recovered ID when status fails and retries only the status read next time', async () => {
    const attempt = checkoutAttempt(order.itemId, 'MOMO');
    const create = vi.spyOn(paymentApi, 'create').mockResolvedValue({ ...order, status: 'PENDING' });
    const status = vi.spyOn(paymentApi, 'status').mockRejectedValueOnce(new Error('offline'));

    await expect(recoverCheckout(attempt, 'https://web.test')).rejects.toThrow('offline');
    const recovered = readCheckoutAttempt()!;
    expect(recovered).toEqual({ ...attempt, orderId: order.orderId, orderCode: order.orderCode });

    status.mockResolvedValue({ orderId: order.orderId, status: 'CANCELLED' });
    expect(await recoverCheckout(recovered, 'https://web.test')).toBeUndefined();
    expect(create).toHaveBeenCalledTimes(1);
    expect(status).toHaveBeenCalledTimes(2);
});
it('preserves pending and paid known orders and does not discard on network errors', async () => {
    const attempt = { ...checkoutAttempt(order.itemId, 'MOMO'), orderId: order.orderId };
    rememberCheckout(attempt);
    const status = vi.spyOn(paymentApi, 'status');
    for (const value of ['PENDING', 'PAID'] as const) {
        status.mockResolvedValue({ orderId: order.orderId, status: value });
        expect(await reconcileCheckout(attempt)).toEqual(attempt);
    }
    status.mockRejectedValue(new Error('network'));
    await expect(reconcileCheckout(attempt)).rejects.toThrow();
    expect(readCheckoutAttempt()?.finished).not.toBe(true);
});
