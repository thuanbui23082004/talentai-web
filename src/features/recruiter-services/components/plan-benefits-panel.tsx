'use client';

import Link from 'next/link';
import type { Ref } from 'react';
import { ArrowRight, BriefcaseBusiness, CalendarDays, Check, CircleCheck, Crown, LockKeyhole, Search, Sparkles, Sprout, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils';
import { getPlanAccess } from '../plan-access';
import { planFeatureLabel, planFeatureValue, planPrice } from '../plan-presentation';
import type { CurrentSubscription, SubscriptionPlan } from '../types';
import { PlanEnrollmentAction } from './plan-enrollment-action';

const FEATURE_ICONS = { MAX_POSTS: BriefcaseBusiness, JOB_DISPLAY_DAYS: CalendarDays, CV_SEARCH_LIMIT: Search, AI_MATCHING: Sparkles };

export function PlanBenefitsPanel({ plan, subscription, unavailable, onClose, onCheckout, ref }: { plan: SubscriptionPlan; subscription?: CurrentSubscription; unavailable: boolean; onClose: () => void; onCheckout: (plan: SubscriptionPlan) => void; ref: Ref<HTMLElement> }) {
    const access = getPlanAccess(plan, subscription);
    const PlanIcon = plan.price === 0 ? Sprout : plan.code === 'PRO' ? Crown : Zap;
    return <section ref={ref} className="service-benefit-panel pricing-benefits-panel" id="plan-benefits" aria-labelledby="plan-benefits-title">
        <header><div><p className="pricing-benefits-eyebrow">CHI TIẾT GÓI DỊCH VỤ</p><h2 id="plan-benefits-title">Quyền lợi {plan.name}</h2>{plan.description && <p className="pricing-benefits-description">{plan.description}</p>}</div><Button size="icon" variant="ghost" aria-label="Đóng chi tiết gói" onClick={onClose}><X size={19} aria-hidden="true" /></Button></header>
        <div className="pricing-benefits-layout">
            <aside className="pricing-benefits-summary"><div className="pricing-benefits-plan"><span><PlanIcon aria-hidden="true" /></span><span>{plan.code}</span></div><p className="pricing-benefits-price">{planPrice(plan)}</p><p className="pricing-benefits-duration"><CalendarDays size={18} aria-hidden="true" />Thời hạn {plan.durationDays} ngày</p>
                {access === 'current' && <p className="pricing-benefits-access"><CircleCheck size={16} aria-hidden="true" />Gói đang sử dụng{subscription?.expiresAt && <span>Hiệu lực đến {formatDate(subscription.expiresAt)}</span>}</p>}
                {access === 'lower' && <p className="pricing-benefits-access"><LockKeyhole size={16} aria-hidden="true" />Bạn đang sử dụng gói cao hơn.</p>}
                <PlanEnrollmentAction plan={plan} subscription={subscription} unavailable={unavailable} onCheckout={onCheckout} className="pricing-benefits-enroll" />
            </aside>
            <div className="pricing-benefits-content"><dl className="pricing-benefits-features">{Object.entries(plan.features).map(([key, value]) => {
                const Icon = FEATURE_ICONS[key as keyof typeof FEATURE_ICONS] ?? Check;
                const included = value !== false && value !== 0;
                return <div key={key} className={included ? '' : 'is-excluded'}><dt><span><Icon aria-hidden="true" /></span>{planFeatureLabel(key)}</dt><dd>{planFeatureValue(key, value)}</dd></div>;
            })}</dl><Link className="pricing-benefits-tools" href="/recruiter/services">Khám phá công cụ tuyển dụng<ArrowRight size={16} aria-hidden="true" /></Link></div>
        </div>
    </section>;
}
