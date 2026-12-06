'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { checkoutSnapshot, readCheckoutAttempt, subscribeCheckout } from '../checkout-storage';
import { paymentProviderLabels } from '../payment-presentation';
import type { SubscriptionPlan } from '../types';

export function CheckoutResume({ plans, onResume }: { plans: SubscriptionPlan[]; onResume: (plan: SubscriptionPlan) => void }) {
    const snapshot = useSyncExternalStore(subscribeCheckout, checkoutSnapshot, () => null);
    const attempt = snapshot ? readCheckoutAttempt() : undefined;
    if (!attempt || attempt.finished) return null;
    const plan = plans.find(plan => plan.id === attempt.planId);
    return <aside className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-4 text-sm" aria-label="Lần mua đang xử lý">
        <p>Có thông tin đăng ký {plan?.name ?? 'gói dịch vụ'} qua {attempt.method === 'BANK' ? 'VietQR / Chuyển khoản' : paymentProviderLabels[attempt.method]} đã lưu. Mở lại để kiểm tra trạng thái giao dịch.</p>
        {attempt.orderId ? <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" href={`/recruiter/billing/result?orderId=${attempt.orderId}`}>Kiểm tra giao dịch</Link> : plan ? <Button variant="outline" onClick={() => onResume(plan)}>Tiếp tục đăng ký trước</Button> : <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" href="/recruiter/payment-history">Xem lịch sử thanh toán</Link>}
    </aside>;
}
