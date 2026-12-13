import { z } from 'zod';
import type { PaymentMethod } from './types';

const storedMethodSchema = z.enum(['VNPAY', 'BANK', 'MOMO', 'ZALOPAY']).transform((value): PaymentMethod => (value === 'BANK' ? 'VNPAY' : value));
const attemptSchema = z.object({
    key: z.uuid(),
    planId: z.guid(),
    method: storedMethodSchema,
    orderId: z.guid().optional(),
    orderCode: z.number().int().safe().optional(),
    finished: z.boolean().optional(),
});
export type CheckoutAttempt = z.infer<typeof attemptSchema>;
type Attempt = CheckoutAttempt;
const STORAGE_KEY = 'talentai:subscription-checkout';
const CHECKOUT_CHANGED = 'talentai:checkout-changed';

export function checkoutSnapshot() {
    try { return sessionStorage.getItem(STORAGE_KEY); } catch { return null; }
}

export function subscribeCheckout(listener: () => void) {
    window.addEventListener(CHECKOUT_CHANGED, listener);
    window.addEventListener('storage', listener);
    return () => {
        window.removeEventListener(CHECKOUT_CHANGED, listener);
        window.removeEventListener('storage', listener);
    };
}

function notifyCheckoutChanged() {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHECKOUT_CHANGED));
}

export function readCheckoutAttempt(): Attempt | undefined {
    try { const parsed = attemptSchema.safeParse(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')); return parsed.success ? parsed.data : undefined; }
    catch { return undefined; }
}

export function rememberCheckout(attempt: Attempt) {
    // Only order IDs and an idempotency key, never auth or payment credentials.
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));
    notifyCheckoutChanged();
}

export function checkoutAttempt(planId: string, method: PaymentMethod): Attempt {
    const previous = readCheckoutAttempt();
    if (previous && !previous.finished) {
        if (previous.planId !== planId || previous.method !== method) throw new Error('CHECKOUT_IN_PROGRESS');
        return previous;
    }
    const attempt = { key: crypto.randomUUID(), planId, method };
    rememberCheckout(attempt);
    return attempt;
}

export function finishCheckout(orderId: string) {
    try { const attempt = readCheckoutAttempt(); if (attempt?.orderId === orderId) rememberCheckout({ ...attempt, finished: true }); } catch { /* Storage is optional on the result screen. */ }
}

export function discardRejectedCheckout() {
    try {
        if (!readCheckoutAttempt()?.orderId) {
            sessionStorage.removeItem(STORAGE_KEY);
            notifyCheckoutChanged();
        }
    } catch { /* A rejected request created no order. */ }
}

export function resolveCheckoutOrder(params: { orderId?: string; checkout?: string; vnpTxnRef?: string }) {
    const attempt = readCheckoutAttempt();
    // The correlation key in our returnUrl survives provider-specific query fields.
    if (params.checkout) return attempt?.key === params.checkout ? attempt.orderId : undefined;
    const id = z.guid().safeParse(params.orderId);
    if (id.success) return id.data;
    if (params.vnpTxnRef) {
        const txnUuid = z.guid().safeParse(params.vnpTxnRef);
        if (txnUuid.success) return txnUuid.data;
        if (attempt?.orderCode !== undefined && String(attempt.orderCode) === params.vnpTxnRef) return attempt.orderId;
    }
    return undefined;
}
