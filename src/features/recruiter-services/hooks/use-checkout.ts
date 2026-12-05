'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { checkoutAttempt, discardRejectedCheckout, readCheckoutAttempt } from '../checkout-storage';
import { isRejectedCheckout, isVietQrPayment, paymentErrorMessage, safePaymentUrl } from '../payment-presentation';
import type { PaymentMethod, SubscriptionOrder, SubscriptionPlan } from '../types';
import { reconcileCheckout } from '../services/reconcile-checkout';
import { createCheckoutOrder, recoverCheckout } from '../services/checkout-order';

export function useCheckout() {
    const router = useRouter();
    const lock = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string>();
    const [order, setOrder] = useState<SubscriptionOrder>();
    const [previousAttempt, setPreviousAttempt] = useState(() => { const value = readCheckoutAttempt(); return value && !value.finished ? value : undefined; });
    const [checkingPrevious, setCheckingPrevious] = useState(Boolean(previousAttempt));

    useEffect(() => {
        const controller = new AbortController();
        async function sync() {
            if (lock.current) return;
            const attempt = readCheckoutAttempt();
            if (!attempt || attempt.finished) {
                if (!controller.signal.aborted) { setPreviousAttempt(undefined); setCheckingPrevious(false); }
                return;
            }
            setCheckingPrevious(true);
            try {
                const value = await reconcileCheckout(attempt, controller.signal);
                if (!controller.signal.aborted && !lock.current) setPreviousAttempt(value);
            } catch { /* Keep unresolved attempts recoverable; a failed read is not cancellation. */ }
            finally { if (!controller.signal.aborted) setCheckingPrevious(false); }
        }
        void sync();
        window.addEventListener('focus', sync);
        return () => { controller.abort(); window.removeEventListener('focus', sync); };
    }, []);

    function handleFailure(error: unknown) {
        const previous = readCheckoutAttempt();
        if (isRejectedCheckout(error) && !previous?.orderId) {
            discardRejectedCheckout();
            setPreviousAttempt(undefined);
        } else setPreviousAttempt(previous && !previous.finished ? previous : undefined);
        setError(error instanceof Error && error.message === 'CHECKOUT_IN_PROGRESS' ? undefined : previous ? paymentErrorMessage(error) : 'Trình duyệt chưa cho phép lưu phiên thanh toán. Vui lòng bật lưu trữ cho trang này rồi thử lại.');
    }

    async function resumePrevious() {
        if (!previousAttempt || lock.current) return;
        lock.current = true;
        setPending(true);
        setError(undefined);
        try {
            const recovered = await recoverCheckout(previousAttempt, window.location.origin);
            setPreviousAttempt(recovered);
            if (!recovered) return;
            // Show the recovered amount/status before any provider redirect.
            router.push(`/recruiter/billing/result?orderId=${recovered.orderId}`);
        } catch (error) { handleFailure(error); }
        finally { lock.current = false; setPending(false); }
    }

    async function submit(plan: SubscriptionPlan, method: PaymentMethod) {
        if (lock.current) return;
        lock.current = true;
        setPending(true);
        setError(undefined);
        try {
            const attempt = checkoutAttempt(plan.id, method);
            if (attempt.orderId) { router.push(`/recruiter/billing/result?orderId=${attempt.orderId}`); return; }
            const result = await createCheckoutOrder(attempt, window.location.origin);
            setOrder(result);
            if (result.amount !== plan.price || result.currency !== plan.currency) return; // Reconfirm a server-side price change.
            proceed(result);
        } catch (error) {
            handleFailure(error);
        } finally { lock.current = false; setPending(false); }
    }

    function proceed(value = order) {
        if (!value) return;
        // VietQR paymentUrl may be the QR image itself. Keep status polling in the app.
        if (isVietQrPayment(value.paymentProvider ?? readCheckoutAttempt()?.method)) {
            router.push(`/recruiter/billing/result?orderId=${value.orderId}`);
            return;
        }
        const target = safePaymentUrl(value.paymentUrl, window.location.origin);
        if (target && ['PENDING', 'CREATED'].includes(value.status)) {
            setPending(true);
            window.location.assign(target);
        } else router.push(`/recruiter/billing/result?orderId=${value.orderId}`);
    }
    return { submit, proceed, resumePrevious, previousAttempt, checkingPrevious, pending, error, order };
}
