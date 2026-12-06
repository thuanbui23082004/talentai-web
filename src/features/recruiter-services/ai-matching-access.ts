import type { CurrentSubscription } from './types';

export function canUseAiMatching(subscription?: CurrentSubscription, now = Date.now()) {
    return subscription?.status === 'ACTIVE'
        && Date.parse(subscription.startedAt ?? '') <= now
        && Date.parse(subscription.expiresAt ?? '') > now
        && subscription.quotas?.AI_MATCHING?.limit === true;
}
