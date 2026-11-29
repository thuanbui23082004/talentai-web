import { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';

export type AdminIntegration = components['schemas']['AdminIntegration'];
export const adminIntegrationSchema: z.ZodType<AdminIntegration> = z.object({
  orders: z.enum(['mock', 'real']),
  areas: z.array(z.object({ area: z.string(), state: z.enum(['mock', 'real', 'unavailable']), message: z.string() })),
  catalog: z.array(z.object({ type: z.enum(['industries', 'positions', 'skills', 'locations']), writable: z.boolean(), status: z.boolean(), description: z.boolean(), message: z.string() })),
});
