import { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';

export const logLevels = ['ERROR', 'WARN', 'INFO'] as const;
export const logCategories = ['AUTH', 'ADMIN', 'SECURITY', 'PAYMENT', 'SYSTEM'] as const;
export const anomalySeverities = ['HIGH', 'MEDIUM', 'LOW'] as const;
export const anomalyTypes = [
  'AUTH_BRUTE_FORCE',
  'UNAUTHORIZED_ADMIN_ACCESS',
  'SERVER_ERROR_SPIKE',
  'WEBHOOK_ANOMALY',
  'RATE_LIMIT_ABUSE',
  'SUSPICIOUS_4XX_BURST',
] as const;

const instant = z.iso.datetime({ offset: true });
const nonNegativeInt = z.number().int().nonnegative();
const dateRangeValid = (value: { from?: string; to?: string }) =>
  !value.from || !value.to || Date.parse(value.from) <= Date.parse(value.to);

const pageMetaSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: nonNegativeInt,
  totalPages: nonNegativeInt,
});

export const systemLogSchema = z.object({
  id: z.string().min(1),
  timestamp: instant,
  level: z.enum(logLevels),
  service: z.string(),
  category: z.enum(logCategories),
  method: z.string(),
  path: z.string(),
  statusCode: z.number().int().min(100).max(599),
  durationMs: nonNegativeInt,
  actorId: z.string().optional(),
  actorRole: z.string().optional(),
  ipAddress: z.string(),
  correlationId: z.string().optional(),
  message: z.string(),
});

export const systemLogSummarySchema = z.object({
  total: nonNegativeInt,
  byLevel: z.object({
    ERROR: nonNegativeInt,
    WARN: nonNegativeInt,
    INFO: nonNegativeInt,
  }),
});

export const systemLogPageSchema = z.object({
  items: systemLogSchema.array(),
  meta: pageMetaSchema,
  summary: systemLogSummarySchema,
});

export const anomalyAlertSchema = z.object({
  id: z.string().min(1),
  detectedAt: instant,
  severity: z.enum(anomalySeverities),
  type: z.enum(anomalyTypes),
  service: z.string(),
  sourceIp: z.string(),
  actorId: z.string().optional(),
  path: z.string(),
  occurrenceCount: nonNegativeInt,
  windowSeconds: nonNegativeInt,
  summary: z.string(),
  correlationId: z.string().optional(),
});

export const anomalySeverityCountsSchema = z.object({
  HIGH: nonNegativeInt,
  MEDIUM: nonNegativeInt,
  LOW: nonNegativeInt,
});

export const anomalyPageSummarySchema = z.object({
  total: nonNegativeInt,
  bySeverity: anomalySeverityCountsSchema,
});

export const anomalyPageSchema = z.object({
  items: anomalyAlertSchema.array(),
  meta: pageMetaSchema,
  summary: anomalyPageSummarySchema,
});

export const anomalySummarySchema = z.object({
  total: nonNegativeInt,
  bySeverity: anomalySeverityCountsSchema,
  byType: z.record(z.string(), nonNegativeInt),
});

export const systemLogQuerySchema = z
  .object({
    level: z.enum(logLevels).optional(),
    service: z.string().trim().min(1).max(100).optional(),
    category: z.enum(logCategories).optional(),
    statusCode: z.coerce.number().int().min(100).max(599).optional(),
    keyword: z.string().trim().min(1).max(200).optional(),
    from: instant.optional(),
    to: instant.optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine(dateRangeValid, { message: 'dateOrder' });

export const anomalyQuerySchema = z
  .object({
    severity: z.enum(anomalySeverities).optional(),
    type: z.enum(anomalyTypes).optional(),
    service: z.string().trim().min(1).max(100).optional(),
    keyword: z.string().trim().min(1).max(200).optional(),
    from: instant.optional(),
    to: instant.optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine(dateRangeValid, { message: 'dateOrder' });

export const anomalySummaryQuerySchema = z
  .object({
    service: z.string().trim().min(1).max(100).optional(),
    from: instant.optional(),
    to: instant.optional(),
  })
  .strict()
  .refine(dateRangeValid, { message: 'dateOrder' });

export type SystemLogLevel = components['schemas']['SystemLogLevel'];
export type SystemLogCategory = components['schemas']['SystemLogCategory'];
export type SystemLog = components['schemas']['SystemLog'];
export type SystemLogPage = components['schemas']['SystemLogPage'];
export type AnomalySeverity = components['schemas']['AnomalySeverity'];
export type AnomalyType = components['schemas']['AnomalyType'];
export type AnomalyAlert = components['schemas']['AnomalyAlert'];
export type AnomalyPage = components['schemas']['AnomalyPage'];
export type AnomalySummary = components['schemas']['AnomalySummary'];
export type SystemLogQuery = z.input<typeof systemLogQuerySchema>;
export type AnomalyQuery = z.input<typeof anomalyQuerySchema>;
export type AnomalySummaryQuery = z.input<typeof anomalySummaryQuerySchema>;
