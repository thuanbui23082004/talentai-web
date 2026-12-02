import { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';
import { adminOrderStatisticsSchema } from './orders';
const count = z.number().int().nonnegative();
export const healthSnapshotSchema = z.object({
  scope: z.literal('gateway-readiness'), checkedAt: z.iso.datetime({ offset: true }),
  services: z.array(z.object({ id: z.enum(['gateway', 'redis']), name: z.string(), status: z.enum(['UP', 'DOWN', 'UNKNOWN', 'UNAVAILABLE']),
    checkedAt: z.iso.datetime({ offset: true }), responseTimeMs: z.number().nonnegative().optional(), source: z.enum(['gateway-liveness', 'gateway-readiness']) })),
}) satisfies z.ZodType<components['schemas']['AdminHealthSnapshot']>;
export const administrativeLocationsSchema = z.object({ source: z.literal('jobs-administrative-locations'), items: z.array(z.object({
  id: z.string().regex(/^[1-9]\d*$/), code: z.string(), name: z.string(), type: z.enum(['PROVINCE', 'WARD']), parentId: z.string().regex(/^[1-9]\d*$/).optional(),
})) }) satisfies z.ZodType<components['schemas']['AdminAdministrativeLocations']>;
export const statusBreakdownSchema = z.object({
  collectedAt: z.iso.datetime({ offset: true }), unavailableSections: z.array(z.enum(['users', 'companies', 'jobs', 'industries', 'finance'])),
  users: z.object({ total: count, candidates: count, recruiters: count, admins: count, active: count, locked: count, disabled: count }).optional(),
  companies: z.object({ total: count, verified: count, pending: count, rejected: count, unverified: count, suspended: count }).optional(),
  jobs: z.object({ total: count, includingDeleted: count, softDeleted: count, byStatus: z.record(z.string(), count) }).optional(),
  industries: z.array(z.object({ id: z.string(), name: z.string(), companyCount: count.optional() })).optional(), finance: adminOrderStatisticsSchema.optional(),
}) satisfies z.ZodType<components['schemas']['AdminStatusBreakdown']>;
export type AdministrativeLocation = components['schemas']['AdminAdministrativeLocation'];
