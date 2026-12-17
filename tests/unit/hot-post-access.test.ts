import { describe, expect, it } from 'vitest';
import { getHotPostAccess } from '@/features/recruiter-services/hot-post-access';
import type { CurrentSubscription } from '@/features/recruiter-services/types';

const now = Date.parse('2026-12-11T10:00:00Z');
const subscription: CurrentSubscription = { plan: { code: 'PRO' }, status: 'ACTIVE', startedAt: '2026-12-01T00:00:00Z', expiresAt: '2027-01-01T00:00:00Z', quotas: { HOT_POSTS: { remaining: 47 } } };
describe('hot posting entitlement', () => {
  it('allows only usable current-period HOT_POSTS quota', () => {
    expect(getHotPostAccess(subscription, now)).toMatchObject({ allowed: true, remaining: 47 });
    expect(getHotPostAccess({ ...subscription, quotas: { HOT_POSTS: { remaining: 'UNLIMITED' } } }, now).allowed).toBe(true);
  });
  it('distinguishes exhausted paid quota from a package without HOT_POSTS', () => {
    expect(getHotPostAccess({ ...subscription, quotas: { HOT_POSTS: { remaining: 0 } } }, now)).toMatchObject({ allowed: false, exhausted: true });
    expect(getHotPostAccess({ ...subscription, plan: { code: 'FREE' }, quotas: {} }, now)).toMatchObject({ allowed: false, exhausted: false });
    expect(getHotPostAccess(undefined, now).allowed).toBe(false);
  });
  it.each([
    { status: 'EXPIRED' }, { expiresAt: '2026-12-10T00:00:00Z' }, { startedAt: '2026-12-12T00:00:00Z' },
    { quotas: { HOT_POSTS: { remaining: true } } }, { quotas: { HOT_POSTS: { remaining: -1 } } },
  ])('does not offer selection for unusable entitlement %j', changes => {
    expect(getHotPostAccess({ ...subscription, ...changes }, now).allowed).toBe(false);
  });
});
