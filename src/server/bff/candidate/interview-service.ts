import { z } from 'zod';
import { getBackendTimeoutMs } from '@/lib/env';
import { candidateInterviewPageSchema, candidateInterviewQuerySchema, candidateInterviewResponseSchema, candidateInterviewSchema } from '@/lib/api/candidate-interview-schemas';
import { readRequestIdentity } from '../auth/session';
import { hasValidCsrf, isTrustedOrigin } from '../auth/cookies';
import { AuthServiceError } from '../auth/service-error';
import { apiError } from '../responses';
import { handleCandidateInterviewMock } from './interview-mock';

const root = '/api/bff/candidate/interviews';
export function isCandidateInterviewRequest(request: Request) { const path = new URL(request.url).pathname; return path === root || path.startsWith(root + '/'); }
export async function handleCandidateInterviews(request: Request, baseUrl?: string) {
    const url = new URL(request.url); const match = /^\/([\w-]+)(\/respond)?$/.exec(url.pathname.slice(root.length));
    const id = match?.[1], write = !!match?.[2];
    if (url.pathname !== root && (!id || !z.uuid().safeParse(id).success)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy lời mời phỏng vấn.');
    if (request.method !== (write ? 'POST' : 'GET')) return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
    try {
        const identity = await readRequestIdentity(request);
        if (!identity || identity.user.status !== 'active') return apiError(401, 'SESSION_EXPIRED', 'Vui lòng đăng nhập lại.');
        if (identity.user.role !== 'candidate') return apiError(403, 'FORBIDDEN', 'Chức năng dành cho ứng viên.');
        if (write && (!isTrustedOrigin(request) || !hasValidCsrf(request))) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
        const query = !id ? candidateInterviewQuerySchema.safeParse(Object.fromEntries(url.searchParams)) : undefined;
        if ((query && !query.success) || (id && url.search)) return apiError(422, 'VALIDATION_FAILED', 'Bộ lọc lịch chưa hợp lệ.');
        let body: z.output<typeof candidateInterviewResponseSchema> | undefined;
        if (write) {
            if (!request.headers.get('content-type')?.includes('application/json')) return apiError(422, 'VALIDATION_FAILED', 'Vui lòng gửi dữ liệu JSON.');
            const raw = await request.text(); if (raw.length > 4000) return apiError(413, 'PAYLOAD_TOO_LARGE', 'Nội dung phản hồi quá dài.');
            let value: unknown; try { value = JSON.parse(raw); } catch { return apiError(422, 'VALIDATION_FAILED', 'Phản hồi chưa hợp lệ.'); }
            const parsed = candidateInterviewResponseSchema.safeParse(value); if (!parsed.success) return apiError(422, 'VALIDATION_FAILED', 'Kiểm tra phản hồi và phiên bản lời mời.'); body = parsed.data;
        }
        const key = request.headers.get('Idempotency-Key');
        if (key && !/^[\x21-\x7e]{1,128}$/.test(key)) return apiError(422, 'VALIDATION_FAILED', 'Mã yêu cầu chưa hợp lệ.');
        const params = new URLSearchParams(); if (query?.success) for (const [name, value] of Object.entries(query.data)) if (value !== undefined) params.set(name, String(value));
        const response = !baseUrl ? await handleCandidateInterviewMock(request, identity.user.id, { id, query: query?.success ? query.data : undefined, body }) : await fetch(`${baseUrl.replace(/\/$/, '')}/candidate/interviews${id ? '/' + id : ''}${write ? '/respond' : ''}${params.size ? '?' + params : ''}`, {
            method: request.method, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(8000)),
            headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(key ? { 'Idempotency-Key': key } : {}) },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
        if (!response.ok) {
            const payload: unknown = await response.json().catch(() => null);
            const upstream = z.object({ error: z.object({ code: z.string() }) }).safeParse(payload);
            const codes = ['STALE_VERSION', 'STALE_INVITATION', 'INTERVIEW_RESPONSE_CLOSED', 'INTERVIEW_ALREADY_RESPONDED', 'INVALID_INTERVIEW_STATE', 'IDEMPOTENCY_KEY_REUSED'] as const;
            const code = upstream.success ? codes.find(code => code === upstream.data.error.code) : undefined;
            const statuses = { 401: 'SESSION_EXPIRED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 422: 'VALIDATION_FAILED', 429: 'RATE_LIMITED' } as const;
            const status = statuses[response.status as keyof typeof statuses];
            return apiError(status ? response.status : 503, code ?? status ?? 'SERVICE_UNAVAILABLE', 'Không thể thực hiện thao tác. Vui lòng kiểm tra và thử lại.');
        }
        const payload: unknown = await response.json();
        const data = query ? candidateInterviewPageSchema.parse(payload) : candidateInterviewSchema.parse(payload);
        if ('items' in data) data.items = data.items.filter(item => item.invitationStatus !== 'draft');
        else if (data.invitationStatus === 'draft') return apiError(404, 'NOT_FOUND', 'Không tìm thấy lời mời phỏng vấn.');
        return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch (error) {
        if (error instanceof AuthServiceError) { const response = apiError(error.status, error.status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Dịch vụ xác thực tạm gián đoạn.'); response.headers.set('Retry-After', String(error.retryAfter)); return response; }
        return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể kết nối dịch vụ phỏng vấn. Vui lòng thử lại.');
    }
}
