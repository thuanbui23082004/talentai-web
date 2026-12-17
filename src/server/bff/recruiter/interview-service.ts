import { z } from 'zod';
import { getBackendTimeoutMs } from '@/lib/env';
import { recruiterInterviewCancelSchema, recruiterInterviewCreateSchema, recruiterInterviewHistorySchema, recruiterInterviewPageSchema, recruiterInterviewQuerySchema, recruiterInterviewResultSchema, recruiterInterviewSchema, recruiterInterviewUpdateSchema, recruiterInterviewVersionSchema } from '@/lib/api/recruiter-interview-schemas';
import { readRequestIdentity } from '../auth/session';
import { hasValidCsrf, isTrustedOrigin } from '../auth/cookies';
import { AuthServiceError } from '../auth/service-error';
import { apiError } from '../responses';
import { handleInterviewMock } from './interview-mock';

const root = '/api/bff/recruiter/interviews';
export function isRecruiterInterviewRequest(request: Request) {
    const path = new URL(request.url).pathname;
    return path === root || path.startsWith(root + '/') || /^\/api\/bff\/recruiter\/applications\/[^/]+\/interviews$/.test(path);
}
export async function handleRecruiterInterviews(request: Request, baseUrl?: string): Promise<Response> {
    const url = new URL(request.url);
    const match = /^\/([\w-]+)(?:\/(send-invitation|cancel|result|history))?$/.exec(url.pathname.slice(root.length));
    const applicationId = /^\/api\/bff\/recruiter\/applications\/([^/]+)\/interviews$/.exec(url.pathname)?.[1];
    const id = match?.[1], action = match?.[2];
    if ((id && !z.uuid().safeParse(id).success) || (applicationId && !z.uuid().safeParse(applicationId).success)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy lịch phỏng vấn.');
    if (!id && !applicationId && url.pathname !== root) return apiError(404, 'NOT_FOUND', 'Không tìm thấy chức năng.');
    const methods = applicationId || action === 'history' ? ['GET'] : action === 'result' ? ['PUT'] : action ? ['POST'] : id ? ['GET', 'PATCH'] : ['GET', 'POST'];
    if (!methods.includes(request.method)) return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
    const write = request.method !== 'GET';
    if (write && (!isTrustedOrigin(request) || !hasValidCsrf(request))) return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
    try {
        const identity = await readRequestIdentity(request);
        if (!identity || identity.user.status !== 'active') return apiError(401, 'SESSION_EXPIRED', 'Vui lòng đăng nhập lại.');
        if (identity.user.role !== 'recruiter') return apiError(403, 'FORBIDDEN', 'Chức năng dành cho nhà tuyển dụng.');
        const key = request.headers.get('Idempotency-Key');
        if (key && !/^[\x21-\x7e]{1,128}$/.test(key)) return apiError(422, 'VALIDATION_FAILED', 'Mã yêu cầu chưa hợp lệ.');
        let body: unknown;
        const query = !id && !applicationId && !write ? recruiterInterviewQuerySchema.safeParse(Object.fromEntries(url.searchParams)) : undefined;
        if (query && !query.success) return apiError(422, 'VALIDATION_FAILED', 'Bộ lọc lịch chưa hợp lệ.');
        if (!query && url.search) return apiError(422, 'VALIDATION_FAILED', 'Tham số không hợp lệ.');
        if (write) {
            if (!request.headers.get('content-type')?.includes('application/json')) return apiError(422, 'VALIDATION_FAILED', 'Vui lòng gửi dữ liệu JSON.');
            const raw = await request.text();
            if (raw.length > 32000) return apiError(413, 'PAYLOAD_TOO_LARGE', 'Nội dung quá dài.');
            let input: unknown;
            try { input = JSON.parse(raw); } catch { return apiError(422, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ.'); }
            const schema = action === 'cancel' ? recruiterInterviewCancelSchema : action === 'result' ? recruiterInterviewResultSchema : action === 'send-invitation' ? recruiterInterviewVersionSchema : id ? recruiterInterviewUpdateSchema : recruiterInterviewCreateSchema;
            const parsed = schema.safeParse(input);
            if (!parsed.success) return apiError(422, 'VALIDATION_FAILED', 'Thông tin phỏng vấn chưa hợp lệ.');
            body = parsed.data;
        }
        if (!baseUrl) return handleInterviewMock(request, identity.user, { id, action, applicationId, query: query?.success ? query.data : undefined, body });
        const params = new URLSearchParams();
        if (query?.success) for (const [key, value] of Object.entries(query.data)) if (value !== undefined) params.set(key, String(value));
        const path = applicationId ? `recruiter/applications/${applicationId}/interviews` : `recruiter/interviews${id ? '/' + id : ''}${action ? '/' + action : ''}`;
        let response: Response | undefined;
        for (let attempt = 0; attempt < (write ? 1 : 3); attempt++) {
            try {
                response = await fetch(`${baseUrl.replace(/\/$/, '')}/${path}${params.size ? '?' + params : ''}`, {
                    method: request.method, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(getBackendTimeoutMs(8000)),
                    headers: { Accept: 'application/json', Authorization: `Bearer ${identity.access}`, ...(write ? { 'Content-Type': 'application/json' } : {}), ...(request.headers.get('Idempotency-Key') ? { 'Idempotency-Key': request.headers.get('Idempotency-Key')! } : {}) },
                    ...(write ? { body: JSON.stringify(body) } : {}),
                });
                break;
            } catch (error) {
                if (write || attempt === 2) throw error;
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
        if (!response) throw new Error('Missing response');
        if (!response.ok) {
            const upstream = await response.json().catch(() => null);
            const code = z.object({ error: z.object({ code: z.string() }) }).safeParse(upstream);
            const statuses = { 401: 'SESSION_EXPIRED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 422: 'VALIDATION_FAILED', 429: 'RATE_LIMITED' } as const;
            const mapped = statuses[response.status as keyof typeof statuses];
            const businessCodes = ['INTERVIEW_TIME_CONFLICT', 'STALE_VERSION', 'INVALID_INTERVIEW_STATE', 'INTERVIEW_NOT_FINISHED', 'INTERVIEW_ALREADY_RESPONDED', 'CANDIDATE_EMAIL_MISSING', 'INVALID_APPLICATION_STATUS', 'IDEMPOTENCY_KEY_REUSED'] as const;
            const businessCode = code.success ? businessCodes.find(value => value === code.data.error.code) : undefined;
            return apiError(mapped ? response.status : 503, businessCode ?? mapped ?? 'SERVICE_UNAVAILABLE', 'Không thể thực hiện thao tác. Vui lòng kiểm tra và thử lại.');
        }
        const json: unknown = await response.json();
        const data = action === 'history' ? recruiterInterviewHistorySchema.parse(json) : applicationId ? z.object({ items: z.array(recruiterInterviewSchema) }).parse(json) : query ? recruiterInterviewPageSchema.parse(json) : recruiterInterviewSchema.parse(json);
        return Response.json(data, { status: response.status, headers: { 'Cache-Control': 'private, no-store' } });
    } catch (error) {
        if (error instanceof AuthServiceError) {
            const response = apiError(error.status, error.status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Dịch vụ xác thực tạm gián đoạn.');
            response.headers.set('Retry-After', String(error.retryAfter)); return response;
        }
        return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể kết nối dịch vụ phỏng vấn. Vui lòng thử lại.');
    }
}
