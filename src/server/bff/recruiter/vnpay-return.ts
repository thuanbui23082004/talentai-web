import { z } from 'zod';
import { subscriptionOrderStateSchema, vnpayReturnResultSchema } from '@/lib/api/subscription-schemas';
import { readRequestIdentity } from '../auth/session';
import { apiError } from '../responses';
import { handleMockVnpayReturn } from './subscription-checkout-mock';

const MAX_VNPAY_QUERY_LENGTH = 4096;
const MAX_VNPAY_PARAM_COUNT = 30;
const VNPAY_PARAM_KEY = /^vnp_[A-Za-z0-9_]+$/;
const RESPONSE_HEADERS = { 'Cache-Control': 'private, no-store' };

/** Match BFF requests that forward VNPay return query parameters for server-side verification. */
export function isVnpayReturnWebhookRequest(request: Request) {
    return new URL(request.url).pathname === '/api/bff/webhooks/vnpay/return';
}

function validateVnpaySearch(search: string) {
    if (!search || search.length > MAX_VNPAY_QUERY_LENGTH) return false;
    const raw = search.startsWith('?') ? search.slice(1) : search;
    if (!raw) return false;
    const parts = raw.split('&');
    if (parts.length > MAX_VNPAY_PARAM_COUNT) return false;
    const seen = new Set<string>();
    let txnRef = '';
    let secureHash = '';
    for (const part of parts) {
        if (!part) return false;
        const eq = part.indexOf('=');
        const rawKey = eq >= 0 ? part.slice(0, eq) : part;
        const rawValue = eq >= 0 ? part.slice(eq + 1) : '';
        let key: string;
        let value: string;
        try {
            key = decodeURIComponent(rawKey);
            value = decodeURIComponent(rawValue.replace(/\+/g, ' '));
        } catch {
            return false;
        }
        if (!VNPAY_PARAM_KEY.test(key) || seen.has(key)) return false;
        seen.add(key);
        if (key === 'vnp_TxnRef') txnRef = value.trim();
        if (key === 'vnp_SecureHash') secureHash = value.trim();
    }
    return Boolean(txnRef && secureHash);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value as Record<string, unknown>
        : undefined;
}

function parseVnpayUpstreamBody(body: unknown) {
    const root = asRecord(body);
    const nested = asRecord(root?.data);
    const hasRejection = (record?: Record<string, unknown>) => {
        if (!record) return false;
        if (record.verified === false || record.valid === false || record.success === false) return true;
        return typeof record.RspCode === 'string' && !['00', '02'].includes(record.RspCode);
    };
    const processed = !(hasRejection(root) || hasRejection(nested));
    const rawOrderId = root?.orderId ?? nested?.orderId;
    const rawStatus = root?.status ?? nested?.status;
    const orderId = z.guid().safeParse(rawOrderId);
    const status = subscriptionOrderStateSchema.safeParse(rawStatus);
    return vnpayReturnResultSchema.parse({
        processed,
        ...(orderId.success ? { orderId: orderId.data } : {}),
        ...(status.success ? { status: status.data } : {}),
    });
}

/** Validate recruiter session and forward raw VNPay return parameters to the backend webhook endpoint. */
export async function handleVnpayReturnWebhook(request: Request, baseUrl?: string): Promise<Response> {
    if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'recruiter') return apiError(403, 'FORBIDDEN', 'Chức năng dành cho nhà tuyển dụng.');
    const source = new URL(request.url);
    if (!validateVnpaySearch(source.search)) {
        return apiError(422, 'VALIDATION_FAILED', 'Tham số phản hồi từ VNPay không hợp lệ.');
    }
    if (!baseUrl) {
        await new Promise(resolve => setTimeout(resolve, request.headers.get('x-mock-scenario') === 'slow' ? 1500 : 200));
        return handleMockVnpayReturn(request, identity.userId, source.searchParams);
    }
    try {
        const response = await fetch(`${baseUrl.replace(/\/$/, '')}/webhooks/vnpay/return${source.search}`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(15000),
        });
        if (response.status === 401) return apiError(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn.');
        if (response.status === 403) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xác thực giao dịch này.');
        if (response.status === 404) return apiError(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng tương ứng.');
        if (response.status === 400 || response.status === 422) {
            return apiError(400, 'BAD_REQUEST', 'Không thể xác thực chữ ký hoặc dữ liệu phản hồi từ VNPay.');
        }
        if (!response.ok) throw new Error('VNPay return webhook unavailable');
        const body: unknown = await response.json().catch(() => null);
        return Response.json(parseVnpayUpstreamBody(body), { headers: RESPONSE_HEADERS });
    } catch {
        return apiError(503, 'SERVICE_UNAVAILABLE', 'Chưa thể đồng bộ kết quả từ VNPay. Vui lòng kiểm tra trạng thái đơn.');
    }
}
