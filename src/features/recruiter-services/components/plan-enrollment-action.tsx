'use client';

import Link from 'next/link';
import { ArrowRight, Check, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getPlanAccess } from '../plan-access';
import type { CurrentSubscription, SubscriptionPlan } from '../types';

export function PlanEnrollmentAction({ plan, subscription, unavailable, onCheckout, className = '' }: { plan: SubscriptionPlan; subscription?: CurrentSubscription; unavailable: boolean; onCheckout: (plan: SubscriptionPlan) => void; className?: string }) {
    const access = getPlanAccess(plan, subscription);
    if (plan.price === 0 && access === 'available' && !unavailable) return <Link className={`service-start-free ${className}`} href="/recruiter/jobs/new">Bắt đầu tuyển dụng<ArrowRight size={19} aria-hidden="true" /></Link>;
    const blocked = unavailable || access !== 'available';
    return <Button className={`pricing-subscribe-button ${className}`} variant="ghost" aria-label={`Đăng ký ${plan.name}`} disabled={blocked} onClick={() => { if (!blocked) onCheckout(plan); }}>
        {access === 'lower' || access === 'unavailable' ? <LockKeyhole aria-hidden="true" /> : access === 'current' ? <Check aria-hidden="true" /> : null}
        {unavailable ? 'Chưa thể đăng ký' : access === 'current' ? 'Đang sử dụng' : access === 'lower' ? 'Đã có gói cao hơn' : access === 'unavailable' ? 'Chưa thể đăng ký' : plan.price === 0 ? 'Bắt đầu tuyển dụng' : 'Đăng ký gói'}
        {!blocked && <ArrowRight aria-hidden="true" />}
    </Button>;
}
