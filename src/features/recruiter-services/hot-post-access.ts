import type { CurrentSubscription } from './types';

export function getHotPostAccess(subscription?: CurrentSubscription, now = Date.now()) {
  const remaining = subscription?.quotas?.HOT_POSTS?.remaining;
  const active = subscription?.status === 'ACTIVE'
    && Date.parse(subscription.startedAt ?? '') <= now
    && Date.parse(subscription.expiresAt ?? '') > now;
  const allowance = remaining === 'UNLIMITED' || (typeof remaining === 'number' && Number.isFinite(remaining) && remaining > 0);
  return {
    allowed: active && allowance,
    remaining: remaining === 'UNLIMITED' ? 'UNLIMITED' as const : typeof remaining === 'number' && Number.isFinite(remaining) ? Math.max(0, remaining) : 0,
    exhausted: active && remaining === 0 && subscription?.plan?.code !== 'FREE',
  };
}
