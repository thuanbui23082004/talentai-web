import { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';

export const activeWindowKeys = ['1m', '5m', '15m'] as const;
export type ActiveWindowKey = (typeof activeWindowKeys)[number];

const nonNegativeInt = z.number().int().nonnegative();

export const activeWindowCountSchema = z.object({
  authenticated: nonNegativeInt,
  guests: nonNegativeInt,
  total: nonNegativeInt,
});

export const activeUsersDataSchema = z.object({
  enabled: z.boolean(),
  timestamp: z.iso.datetime({ offset: true }),
  inFlightRequests: nonNegativeInt,
  windows: z.object({
    '1m': activeWindowCountSchema,
    '5m': activeWindowCountSchema,
    '15m': activeWindowCountSchema,
  }),
});

export type ActiveWindowCount = components['schemas']['ActiveWindowCount'];
export type ActiveUsersData = components['schemas']['ActiveUsersData'];
