import type { CurrentSubscription, SubscriptionPlan } from './types';

const PLAN_TIERS: Record<string, number> = { FREE: 0, BASIC: 1, PRO: 2 };
export type PlanAccess = 'available' | 'current' | 'lower' | 'unavailable';

export function getPlanAccess(plan: Pick<SubscriptionPlan, 'code'>, subscription?: CurrentSubscription): PlanAccess {
    if (subscription?.status !== 'ACTIVE') return 'available';
    const currentCode = subscription.plan?.code?.trim().toUpperCase();
    const targetCode = plan.code.trim().toUpperCase();
    if (currentCode === targetCode) return 'current';
    // Compare tiers rather than prices: discounts must not turn an upgrade into a downgrade.
    const currentTier = currentCode ? PLAN_TIERS[currentCode] : undefined;
    const targetTier = PLAN_TIERS[targetCode];
    if (currentTier === undefined || targetTier === undefined) return 'unavailable';
    return targetTier < currentTier ? 'lower' : 'available';
}
