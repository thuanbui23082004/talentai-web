import { expect, it } from 'vitest';
import { canUseAiMatching } from '@/features/recruiter-services/ai-matching-access';
import type { CurrentSubscription } from '@/features/recruiter-services/types';

const now = Date.parse('2026-11-28T00:00:00Z');
const paid: CurrentSubscription = { status: 'ACTIVE', startedAt: '2026-11-27T00:00:00Z', expiresAt: '2026-12-27T00:00:00Z', quotas: { AI_MATCHING: { limit: true } } };

it('allows AI only for an active, started, unexpired subscription with the boolean entitlement', () => {
    expect(canUseAiMatching(paid, now)).toBe(true);
    for (const subscription of [undefined, {}, { ...paid, status: 'EXPIRED' }, { ...paid, status: 'CANCELLED' }, { ...paid, startedAt: '2026-12-01T00:00:00Z' }, { ...paid, expiresAt: '2026-11-28T00:00:00Z' }, { ...paid, quotas: {} }, { ...paid, quotas: { AI_MATCHING: { limit: false } } }, { ...paid, quotas: { AI_MATCHING: { limit: 'true' } } }]) {
        expect(canUseAiMatching(subscription, now)).toBe(false);
    }
});
