import { z } from 'zod';
import { getServerEnv, getBackendTimeoutMs } from '@/lib/env';
import { adminOrderPageSchema, adminOrderSchema, adminRefundPageSchema, adminRefundSchema, adminTransactionSchema, adminOrderStatisticsSchema, orderStatuses, refundStatuses, refundInputSchema, manualRefundInputSchema } from '@/features/admin/schemas/orders';
import { hasValidCsrf, isTrustedOrigin } from '@/server/bff/auth/cookies';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { apiError } from '@/server/bff/responses';

const path = /^\/api\/bff\/admin\/orders(?:\/([^/]+)(?:\/(refunds|transactions|cancel|refund(?:\/complete-manual)?))?)?$/;
const rawOrder = z.object({ orderId: z.uuid(), orderCode: z.number().int().safe(), userId: z.uuid(), itemType: z.enum(['SUBSCRIPTION', 'JOB_BOOST', 'CV_VIEW_CREDITS']), itemId: z.string(), paymentProvider: z.string().nullish(), amount: z.number().nonnegative(), currency: z.string(), description: z.string().nullish(), status: z.enum(orderStatuses), createdAt: z.string(), updatedAt: z.string().nullish(), expiresAt: z.string().nullish() });
const rawRefund = z.object({ refundId: z.uuid(), orderId: z.uuid(), orderCode: z.number().int().safe(), userId: z.uuid(), initiatedBy: z.uuid().nullish(), amount: z.number().nonnegative(), currency: z.string(), provider: z.string(), providerRefundId: z.string().nullish(), reason: z.string(), source: z.enum(['ADMIN_API', 'SAGA_COMPENSATION']), status: z.enum(refundStatuses), createdAt: z.string(), updatedAt: z.string().nullish() });
const rawTransaction = z.object({ id: z.uuid(), orderId: z.uuid(), provider: z.string(), providerTxnId: z.string().nullish(), providerOrderId: z.string().nullish(), amount: z.number().nonnegative(), currency: z.string(), status: z.enum(['SUCCESS', 'FAILED', 'PENDING', 'REFUNDED']), createdAt: z.string() });
const paging = { page: z.coerce.number().int().min(1).max(10001).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20), sort: z.enum(['newest', 'oldest']).default('newest') };
const filters = z.object({ ...paging, status: z.enum(orderStatuses).optional(), userId: z.uuid().optional(), provider: z.enum(['VNPAY', 'MOMO', 'ZALOPAY', 'VIETQR']).optional() }).strict();
const refundFilters = z.object({ ...paging, status: z.enum(refundStatuses).optional() }).strict();
function rawPage<T extends z.ZodType>(row: T) { return z.object({ content: z.array(row), number: z.number().int().nonnegative(), size: z.number().int().positive(), totalElements: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }); }
const reply = (body: unknown) => Response.json(body, { headers: { 'Cache-Control': 'private, no-store' } });
function failure(status: number) {
  const mapped = [400, 422].includes(status) ? 422 : [401, 403, 404, 409, 429].includes(status) ? status : 503;
  const code = mapped === 422 ? 'VALIDATION_FAILED' : mapped === 401 ? 'UNAUTHENTICATED' : mapped === 403 ? 'FORBIDDEN' : mapped === 404 ? 'NOT_FOUND' : mapped === 409 ? 'CONFLICT' : mapped === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE';
  return apiError(mapped, code, 'Không thể xác nhận kết quả xử lý đơn hàng. Vui lòng tải lại dữ liệu trước khi thao tác tiếp.');
}
async function upstreamFailure(response: Response) {
  // Translate known business codes; never forward provider messages or raw responses.
  const body = z.object({ error: z.object({ code: z.string() }) }).safeParse(await response.json().catch(() => null));
  if (body.success && body.data.error.code === 'INVALID_ORDER_STATE') return failure(409);
  if (body.success && body.data.error.code === 'REFUND_AMOUNT_MISMATCH') return failure(422);
  return failure(response.status);
}
function mapOrder(raw: z.infer<typeof rawOrder>) {
  return adminOrderSchema.parse({ id: raw.orderId, orderCode: String(raw.orderCode), userId: raw.userId, itemType: raw.itemType, itemId: raw.itemId, provider: raw.paymentProvider ?? undefined, amount: raw.amount, currency: raw.currency, description: raw.description ?? undefined, status: raw.status, createdAt: raw.createdAt, updatedAt: raw.updatedAt ?? undefined, expiresAt: raw.expiresAt ?? undefined });
}
function mapRefund(raw: z.infer<typeof rawRefund>) {
  return adminRefundSchema.parse({ ...raw, id: raw.refundId, orderCode: String(raw.orderCode), initiatedBy: raw.initiatedBy ?? undefined, providerRefundId: raw.providerRefundId ?? undefined, updatedAt: raw.updatedAt ?? undefined });
}
// In-flight protection within this BFF process only. Not a durable idempotency mechanism.
const state = globalThis as typeof globalThis & { talentaiOrderWrites?: Set<string> };
const writes = state.talentaiOrderWrites ??= new Set<string>();
export function isAdminOrdersRequest(request: Request) { return path.test(new URL(request.url).pathname); }
export async function handleAdminOrders(request: Request, baseUrl: string) {
  const source = new URL(request.url), match = path.exec(source.pathname);
  if (!match) return failure(404);
  const first = match[1], action = match[2], collection = first === 'refunds' && !action, statistics = first === 'statistics' && !action;
  const itemId = collection || statistics ? undefined : first;
  const mutation = ['cancel', 'refund', 'refund/complete-manual'].includes(action ?? '');
  if (request.method !== (mutation ? 'POST' : 'GET')) return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
  let writeKey: string | undefined;
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return failure(401);
    if (identity.user.role !== 'admin') return failure(403);
    if ((getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) !== 'real') return failure(503);
    if (mutation && (!isTrustedOrigin(request) || !hasValidCsrf(request))) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
    if (itemId && !z.uuid().safeParse(itemId).success) return failure(422);
    if (itemId || statistics) { if (source.search) return failure(422); }
    const call = (endpoint: string, body?: unknown) => fetch(`${baseUrl.replace(/\/$/, '')}/${endpoint}`, {
      method: mutation ? 'POST' : 'GET', headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(20000)),
    });
    let endpoint: string, payload: unknown;
    if (!first || collection) {
      const query = (collection ? refundFilters : filters).safeParse(Object.fromEntries(source.searchParams));
      if (!query.success) return failure(422);
      const search = new URLSearchParams({ page: String(query.data.page - 1), size: String(query.data.pageSize), sort: query.data.sort === 'oldest' ? 'createdAt,asc' : 'createdAt,desc' });
      for (const key of ['status', 'userId', 'provider'] as const) {
        if (key in query.data) { const value = query.data[key as keyof typeof query.data]; if (typeof value === 'string') search.set(key, value); }
      }
      endpoint = `admin/orders${collection ? '/refunds' : ''}?${search}`;
    } else if (statistics) endpoint = 'admin/orders/statistics';
    else {
      endpoint = `${action?.startsWith('refund') ? 'admin/orders' : 'orders'}/${itemId}${action ? '/' + action : ''}`;
      if (mutation) {
        const raw = await request.text();
        let body: unknown;
        try { body = raw ? JSON.parse(raw) : {}; } catch { return failure(422); }
        const parsed = (action === 'refund' ? refundInputSchema : action === 'refund/complete-manual' ? manualRefundInputSchema : z.object({}).strict()).safeParse(body);
        if (!parsed.success) return failure(422);
        payload = action === 'cancel' ? undefined : parsed.data;
        const key = `${baseUrl}/${itemId}`;
        if (writes.has(key)) return failure(409);
        writes.add(key); writeKey = key;
      }
    }
    const upstream = await call(endpoint, payload);
    if (!upstream.ok) return upstreamFailure(upstream);
    const body: unknown = await upstream.json();
    if (statistics) return reply(adminOrderStatisticsSchema.parse(body));
    if (!first || collection) {
      if (collection) {
        const result = rawPage(rawRefund).parse(body);
        return reply(adminRefundPageSchema.parse({ items: result.content.map(mapRefund), meta: { page: result.number + 1, pageSize: result.size, totalItems: result.totalElements, totalPages: result.totalPages } }));
      }
      const result = rawPage(rawOrder).parse(body);
      return reply(adminOrderPageSchema.parse({ items: result.content.map(mapOrder), meta: { page: result.number + 1, pageSize: result.size, totalItems: result.totalElements, totalPages: result.totalPages } }));
    }
    if (action === 'refunds') {
      const rows = z.array(rawRefund).parse(body);
      if (rows.some(row => row.orderId !== itemId)) return failure(503);
      return reply(rows.map(mapRefund));
    }
    if (action === 'transactions') {
      const rows = z.array(rawTransaction).parse(body);
      if (rows.some(row => row.orderId !== itemId)) return failure(503);
      return reply(rows.map(raw => adminTransactionSchema.parse({ ...raw, providerTxnId: raw.providerTxnId ?? undefined, providerOrderId: raw.providerOrderId ?? undefined })));
    }
    if (action?.startsWith('refund')) {
      const result = rawRefund.parse(body);
      return result.orderId === itemId ? reply(mapRefund(result)) : failure(503);
    }
    const result = rawOrder.parse(body);
    return result.orderId === itemId ? reply(mapOrder(result)) : failure(503);
  } catch { return failure(503); }
  finally { if (writeKey) writes.delete(writeKey); }
}
