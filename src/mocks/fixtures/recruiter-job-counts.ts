import type { components } from '@/lib/api/generated/schema';

export const mockRecruiterJobCounts: components['schemas']['RecruiterJobCounts'] = {
    total: 4,
    byStatus: { DRAFT: 0, PENDING_REVIEW: 0, REJECTED: 0, HIDDEN: 0, ACTIVE: 3, PAUSED: 0, CLOSED: 0, EXPIRED: 1 },
};
