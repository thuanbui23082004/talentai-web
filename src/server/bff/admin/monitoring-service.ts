import { z } from 'zod';
import {
  anomalyAlertSchema,
  anomalyPageSchema,
  anomalyQuerySchema,
  anomalySeverities,
  anomalySummaryQuerySchema,
  anomalySummarySchema,
  anomalyTypes,
  logCategories,
  logLevels,
  systemLogPageSchema,
  systemLogQuerySchema,
  systemLogSchema,
} from '@/features/admin/schemas/monitoring';
import {
  finishError,
  instant,
  moderationContext,
  moderationError,
  reply,
} from './moderation-upstream';

const route = /^\/api\/bff\/admin\/(system-logs|anomalies(?:\/summary)?)$/;
const nonNegativeInt = z.number().int().nonnegative();

const rawSystemLogSchema = z.object({
  id: z.string().min(1),
  timestamp: instant,
  level: z.enum(logLevels),
  service: z.string().nullish().transform((value) => value?.trim() || 'unknown'),
  category: z.enum(logCategories),
  method: z.string().nullish().transform((value) => value?.trim() || ''),
  path: z.string().nullish().transform((value) => value ?? ''),
  statusCode: z.number().int().min(100).max(599),
  durationMs: z.number().nonnegative().nullish().transform((value) => Math.round(value ?? 0)),
  actorId: z.string().nullish(),
  actorRole: z.string().nullish(),
  ipAddress: z.string().nullish().transform((value) => value?.trim() || 'unknown'),
  correlationId: z.string().nullish(),
  message: z.string().nullish().transform((value) => value ?? ''),
});

const rawSystemLogPageSchema = z.object({
  content: z.array(rawSystemLogSchema),
  totalElements: nonNegativeInt,
  totalPages: nonNegativeInt,
  size: z.number().int().positive(),
  number: nonNegativeInt,
  summary: z
    .object({
      total: nonNegativeInt.optional(),
      byLevel: z
        .object({
          ERROR: nonNegativeInt.optional(),
          WARN: nonNegativeInt.optional(),
          INFO: nonNegativeInt.optional(),
        })
        .optional(),
    })
    .optional(),
});

const rawAnomalyAlertSchema = z.object({
  id: z.string().min(1),
  detectedAt: instant,
  severity: z.enum(anomalySeverities),
  type: z.enum(anomalyTypes),
  service: z.string().nullish().transform((value) => value?.trim() || 'unknown'),
  sourceIp: z.string().nullish().transform((value) => value?.trim() || 'unknown'),
  actorId: z.string().nullish(),
  path: z.string().nullish().transform((value) => value ?? ''),
  occurrenceCount: nonNegativeInt,
  windowSeconds: nonNegativeInt,
  summary: z.string().nullish().transform((value) => value ?? ''),
  correlationId: z.string().nullish(),
});

const rawAnomalyPageSchema = z.object({
  content: z.array(rawAnomalyAlertSchema),
  totalElements: nonNegativeInt,
  totalPages: nonNegativeInt,
  size: z.number().int().positive(),
  number: nonNegativeInt,
  summary: z
    .object({
      total: nonNegativeInt.optional(),
      bySeverity: z
        .object({
          HIGH: nonNegativeInt.optional(),
          MEDIUM: nonNegativeInt.optional(),
          LOW: nonNegativeInt.optional(),
        })
        .optional(),
    })
    .optional(),
});

const rawAnomalySummarySchema = z.object({
  total: nonNegativeInt.optional(),
  bySeverity: z
    .object({
      HIGH: nonNegativeInt.optional(),
      MEDIUM: nonNegativeInt.optional(),
      LOW: nonNegativeInt.optional(),
    })
    .optional(),
  byType: z.record(z.string(), nonNegativeInt).optional(),
});

// Gateway runtime responses use { success: true, data }; keep ServiceEnvelope compatibility as well.
const gatewayEnvelopeSchema = z.union([
  z.object({
    success: z.literal(true),
    data: z.unknown(),
  }),
  z.object({
    code: z.literal(200),
    message: z.string(),
    data: z.unknown(),
  }),
]);

function serviceData<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const envelope = gatewayEnvelopeSchema.parse(body);
  return schema.parse(envelope.data);
}

function mapSystemLog(raw: z.infer<typeof rawSystemLogSchema>) {
  return systemLogSchema.parse({
    id: raw.id,
    timestamp: new Date(raw.timestamp).toISOString(),
    level: raw.level,
    service: raw.service,
    category: raw.category,
    method: raw.method,
    path: raw.path,
    statusCode: raw.statusCode,
    durationMs: raw.durationMs,
    ...(raw.actorId ? { actorId: raw.actorId } : {}),
    ...(raw.actorRole ? { actorRole: raw.actorRole } : {}),
    ipAddress: raw.ipAddress,
    ...(raw.correlationId ? { correlationId: raw.correlationId } : {}),
    message: raw.message,
  });
}

function mapAnomalyAlert(raw: z.infer<typeof rawAnomalyAlertSchema>) {
  return anomalyAlertSchema.parse({
    id: raw.id,
    detectedAt: new Date(raw.detectedAt).toISOString(),
    severity: raw.severity,
    type: raw.type,
    service: raw.service,
    sourceIp: raw.sourceIp,
    ...(raw.actorId ? { actorId: raw.actorId } : {}),
    path: raw.path,
    occurrenceCount: raw.occurrenceCount,
    windowSeconds: raw.windowSeconds,
    summary: raw.summary,
    ...(raw.correlationId ? { correlationId: raw.correlationId } : {}),
  });
}

export function isAdminMonitoringRequest(request: Request) {
  return route.test(new URL(request.url).pathname);
}

export async function handleAdminMonitoringService(
  request: Request,
  base: string,
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const match = route.exec(url.pathname);
    if (!match) return moderationError(404);
    if (request.method !== 'GET') return moderationError(405);

    const call = await moderationContext(request, base);
    if ([...url.searchParams.keys()].some((key) => url.searchParams.getAll(key).length > 1)) {
      return moderationError(422);
    }

    const rawParams = Object.fromEntries(url.searchParams);
    const target = match[1];

    if (target === 'system-logs') {
      const parsed = systemLogQuerySchema.safeParse(rawParams);
      if (!parsed.success) return moderationError(422);
      const q = parsed.data;
      const upstream = new URLSearchParams({
        page: String(q.page - 1),
        size: String(q.pageSize),
      });
      if (q.level) upstream.set('level', q.level);
      if (q.service) upstream.set('service', q.service);
      if (q.category) upstream.set('category', q.category);
      if (q.statusCode !== undefined) upstream.set('statusCode', String(q.statusCode));
      if (q.keyword) upstream.set('keyword', q.keyword);
      if (q.from) upstream.set('from', q.from);
      if (q.to) upstream.set('to', q.to);

      const data = serviceData(rawSystemLogPageSchema, await call(`admin/system-logs?${upstream}`));
      const byLevel = {
        ERROR: data.summary?.byLevel?.ERROR ?? 0,
        WARN: data.summary?.byLevel?.WARN ?? 0,
        INFO: data.summary?.byLevel?.INFO ?? 0,
      };
      return reply(
        systemLogPageSchema.parse({
          items: data.content.map(mapSystemLog),
          meta: {
            page: data.number + 1,
            pageSize: data.size,
            totalItems: data.totalElements,
            totalPages: data.totalPages,
          },
          summary: {
            total: data.summary?.total ?? data.totalElements,
            byLevel,
          },
        }),
      );
    }

    if (target === 'anomalies/summary') {
      const parsed = anomalySummaryQuerySchema.safeParse(rawParams);
      if (!parsed.success) return moderationError(422);
      const q = parsed.data;
      const upstream = new URLSearchParams();
      if (q.service) upstream.set('service', q.service);
      if (q.from) upstream.set('from', q.from);
      if (q.to) upstream.set('to', q.to);
      const suffix = upstream.size > 0 ? `?${upstream}` : '';

      const data = serviceData(rawAnomalySummarySchema, await call(`admin/anomalies/summary${suffix}`));
      const bySeverity = {
        HIGH: data.bySeverity?.HIGH ?? 0,
        MEDIUM: data.bySeverity?.MEDIUM ?? 0,
        LOW: data.bySeverity?.LOW ?? 0,
      };
      return reply(
        anomalySummarySchema.parse({
          total: data.total ?? bySeverity.HIGH + bySeverity.MEDIUM + bySeverity.LOW,
          bySeverity,
          byType: data.byType ?? {},
        }),
      );
    }

    const parsed = anomalyQuerySchema.safeParse(rawParams);
    if (!parsed.success) return moderationError(422);
    const q = parsed.data;
    const upstream = new URLSearchParams({
      page: String(q.page - 1),
      size: String(q.pageSize),
    });
    if (q.severity) upstream.set('severity', q.severity);
    if (q.type) upstream.set('type', q.type);
    if (q.service) upstream.set('service', q.service);
    if (q.keyword) upstream.set('keyword', q.keyword);
    if (q.from) upstream.set('from', q.from);
    if (q.to) upstream.set('to', q.to);

    const data = serviceData(rawAnomalyPageSchema, await call(`admin/anomalies?${upstream}`));
    const bySeverity = {
      HIGH: data.summary?.bySeverity?.HIGH ?? 0,
      MEDIUM: data.summary?.bySeverity?.MEDIUM ?? 0,
      LOW: data.summary?.bySeverity?.LOW ?? 0,
    };
    return reply(
      anomalyPageSchema.parse({
        items: data.content.map(mapAnomalyAlert),
        meta: {
          page: data.number + 1,
          pageSize: data.size,
          totalItems: data.totalElements,
          totalPages: data.totalPages,
        },
        summary: {
          total: data.summary?.total ?? data.totalElements,
          bySeverity,
        },
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Admin monitoring payload validation failed', {
        path: new URL(request.url).pathname,
        issues: error.issues.map((issue) => ({ path: issue.path.join('.'), code: issue.code })),
      });
    } else if (!(error instanceof Response)) {
      console.error('Admin monitoring upstream request failed', {
        path: new URL(request.url).pathname,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
    return finishError(error);
  }
}
