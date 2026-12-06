import { paymentApi } from './payment-api';
import { finishCheckout, readCheckoutAttempt, type CheckoutAttempt } from '../checkout-storage';
import type { SubscriptionOrderState } from '../types';

const isClosedCheckout = (status: SubscriptionOrderState) => ['CANCELLED', 'FAILED', 'EXPIRED', 'REFUNDED'].includes(status);

export async function reconcileCheckout(attempt: CheckoutAttempt, signal?: AbortSignal): Promise<CheckoutAttempt | undefined> {
    // Missing IDs are recovered by an explicit replay with the original key.
    // A matching plan/provider in history does not identify this checkout.
    const id = attempt.orderId;
    if (!id) return attempt;

    const { status } = await paymentApi.status(id, signal);
    if (signal?.aborted || readCheckoutAttempt()?.key !== attempt.key) return attempt;
    if (isClosedCheckout(status)) {
        finishCheckout(id);
        return undefined;
    }
    return attempt;
}
