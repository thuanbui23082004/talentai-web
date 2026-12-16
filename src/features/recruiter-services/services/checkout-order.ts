import { rememberCheckout, type CheckoutAttempt } from '../checkout-storage';
import { paymentApi } from './payment-api';
import { reconcileCheckout } from './reconcile-checkout';

export async function createCheckoutOrder(attempt: CheckoutAttempt, origin: string) {
    const callback = new URL('/recruiter/billing/result', origin);
    callback.searchParams.set('checkout', attempt.key);
    callback.searchParams.set('result', 'return');
    const returnUrl = callback.href;
    callback.searchParams.set('result', 'cancel');

    const order = await paymentApi.create({
        itemType: 'SUBSCRIPTION',
        itemId: attempt.planId,
        paymentMethod: attempt.method,
        returnUrl,
        cancelUrl: callback.href,
    }, attempt.key);

    // Persist the ID before checking status so a failed read remains recoverable.
    rememberCheckout({
        ...attempt,
        orderId: order.orderId,
        ...(order.orderCode !== undefined ? { orderCode: order.orderCode } : {}),
    });
    return order;
}

export async function recoverCheckout(attempt: CheckoutAttempt, origin: string) {
    let resolved = attempt;
    if (!resolved.orderId) {
        const order = await createCheckoutOrder(attempt, origin);
        resolved = { ...attempt, orderId: order.orderId };
    }

    // POST may return the original cached PENDING response after cancellation.
    // Only the status endpoint decides whether the checkout has ended.
    return reconcileCheckout(resolved);
}
