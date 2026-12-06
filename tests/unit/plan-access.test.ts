import { describe, expect, it } from 'vitest';
import { getPlanAccess } from '@/features/recruiter-services/plan-access';

describe('subscription tier selection', () => {
    it('locks Free and Basic and marks Pro as current for an active Pro subscription', () => {
        const current = { status: 'ACTIVE', plan: { code: 'PRO' } };
        expect(getPlanAccess({ code: 'FREE' }, current)).toBe('lower');
        expect(getPlanAccess({ code: 'BASIC' }, current)).toBe('lower');
        expect(getPlanAccess({ code: 'PRO' }, current)).toBe('current');
    });

    it('allows upgrades and compares plan tiers independently of prices', () => {
        expect(getPlanAccess({ code: 'PRO' }, { status: 'ACTIVE', plan: { code: 'BASIC' } })).toBe('available');
        expect(getPlanAccess({ code: 'FREE' }, { status: 'ACTIVE', plan: { code: 'BASIC' } })).toBe('lower');
        expect(getPlanAccess({ code: 'BASIC' }, { status: 'ACTIVE', plan: { code: 'FREE' } })).toBe('available');
        expect(getPlanAccess({ code: 'BASIC' }, { status: 'ACTIVE', plan: { code: 'BASIC' } })).toBe('current');
    });

    it('allows choosing a lower tier after the previous subscription is no longer active', () => {
        for (const status of ['EXPIRED', 'CANCELLED', 'NONE']) expect(getPlanAccess({ code: 'FREE' }, { status, plan: { code: 'PRO' } })).toBe('available');
        expect(getPlanAccess({ code: 'BASIC' }, undefined)).toBe('available');
    });

    it('does not assume a tier when the active plan is missing or unknown', () => {
        expect(getPlanAccess({ code: 'BASIC' }, { status: 'ACTIVE', plan: null })).toBe('unavailable');
        expect(getPlanAccess({ code: 'PRO' }, { status: 'ACTIVE', plan: { code: 'ENTERPRISE' } })).toBe('unavailable');
        expect(getPlanAccess({ code: 'pro' }, { status: 'ACTIVE', plan: { code: ' PRO ' } })).toBe('current');
    });
});
