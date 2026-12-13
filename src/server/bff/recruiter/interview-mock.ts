import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';
import { mockRecruiterInterviews } from '@/mocks/fixtures/recruiter-interviews';
import { recruiterInterviewCreateSchema, recruiterInterviewUpdateSchema, recruiterInterviewCancelSchema, recruiterInterviewResultSchema, recruiterInterviewVersionSchema, type recruiterInterviewQuerySchema } from '@/lib/api/recruiter-interview-schemas';
import { apiError } from '../responses';
import { getRecruiterApplicationStore } from './application-store';
import { getRecruiterMockStore } from './mock-store';
import { getMockAccounts } from './account-store';
import { mockJobApplicants, mockJobApplicationDetail, updateMockJobApplicantStatus } from './mock-job-applicants';
import { getInterviewWorkspaces, mockInterviewNow } from '../interviews/mock-store';
export { getInterviewWorkspaces } from '../interviews/mock-store';

type Interview = components['schemas']['RecruiterInterview'];
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
export function mockInterviewDay(value: string, timezone: string) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}
export async function handleInterviewMock(request: Request, user: components['schemas']['User'], context: {
    id?: string; action?: string; applicationId?: string; query?: z.output<typeof recruiterInterviewQuerySchema>; body: unknown;
}) {
    const companyId = getRecruiterMockStore().workspaces.get(user.id)?.companyId ?? user.companyId ?? getMockAccounts().get(user.id)?.user.companyId;
    if (!companyId) return apiError(404, 'NOT_FOUND', 'Chưa có doanh nghiệp.');
    const stores = getInterviewWorkspaces();
    let store = stores.get(companyId);
    if (!store) {
        const items = structuredClone(mockRecruiterInterviews.filter(item => item.company?.id === companyId));
        store = { items, keys: new Map(), history: items.map((item, i) => ({ id: `92000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, interviewId: item.id, actorId: user.id, action: 'created', after: structuredClone(item), createdAt: item.createdAt })) };
        stores.set(companyId, store);
    }
    const { id, action, applicationId, query, body } = context;
    const now = mockInterviewNow();
    if (applicationId && !getRecruiterApplicationStore().some(app => app.id === applicationId && getRecruiterMockStore().jobs.some(job => job.id === app.jobId && job.company.id === companyId))) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hồ sơ thuộc doanh nghiệp.');
    if (request.headers.get('x-mock-scenario') === 'error') return apiError(503, 'SERVICE_UNAVAILABLE', 'Dịch vụ tạm gián đoạn.');
    if (query || applicationId) {
        const q = query;
        const rows = (request.headers.get('x-mock-scenario') === 'empty' ? [] : store.items).filter(item => item.company?.id === companyId &&
            (!applicationId || item.applicationId === applicationId) && (!q?.applicationId || item.applicationId === q.applicationId) &&
            (!q?.jobId || item.jobId === q.jobId) && (!q?.status || item.status === q.status) && (!q?.invitationStatus || item.invitationStatus === q.invitationStatus) &&
            (!q?.from || mockInterviewDay(new Date(Date.parse(item.endTime) - 1).toISOString(), q.timezone) >= q.from) && (!q?.to || mockInterviewDay(item.startTime, q.timezone) <= q.to)
        ).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
        return reply(q ? { items: rows.slice((q.page - 1) * q.pageSize, q.page * q.pageSize), meta: { page: q.page, pageSize: q.pageSize, totalItems: rows.length, totalPages: Math.ceil(rows.length / q.pageSize) } } : { items: rows });
    }
    const item = id ? store.items.find(item => item.id === id && item.company?.id === companyId) : undefined;
    if (id && !item) return apiError(404, 'NOT_FOUND', 'Không tìm thấy lịch phỏng vấn.');
    if (request.method === 'GET') return reply(action === 'history' ? { items: store.history.filter(entry => entry.interviewId === id).toReversed() } : item);
    const suppliedKey = request.headers.get('Idempotency-Key');
    const key = suppliedKey ? `${user.id}:${suppliedKey}` : undefined;
    const fingerprint = JSON.stringify({ id, action, body });
    if (key && store.keys.has(key)) {
        const saved = store.keys.get(key)!;
        return saved.fingerprint === fingerprint ? reply(saved.item, id ? 200 : 201) : apiError(409, 'CONFLICT', 'Khóa yêu cầu đã được sử dụng.');
    }
    const before = item ? structuredClone(item) : undefined;
    let next: Interview;
    let historyAction = action ?? (id ? 'updated' : 'created');
    if (!id) {
        const input = recruiterInterviewCreateSchema.parse(body);
        const app = getRecruiterApplicationStore().find(app => app.id === input.applicationId);
        if (!app) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hồ sơ.');
        const response = mockJobApplicants(user, app.jobId, { page: 1, pageSize: 100 });
        if (!response.ok) return response;
        const page: components['schemas']['JobApplicantPage'] = await response.json();
        const applicant = page.items.find(row => row.id === app.id);
        if (!applicant || !['shortlisted', 'interview_scheduled'].includes(applicant.status)) return apiError(409, 'CONFLICT', 'Hồ sơ chưa ở bước phù hợp để phỏng vấn.');
        const { sendInvitation, ...fields } = input;
        next = { ...fields, id: randomUUID(), jobId: app.jobId, jobTitle: app.jobTitle, candidate: { id: app.candidate.id, fullName: app.candidate.fullName }, company: { id: companyId, name: getRecruiterMockStore().jobs.find(job => job.company.id === companyId)?.company.name ?? '' }, invitationStatus: sendInvitation ? 'pending' : 'draft', invitationRevision: sendInvitation ? 1 : 0, status: 'scheduled', version: 0, createdAt: now, updatedAt: now };
    } else {
        const expected = recruiterInterviewVersionSchema.passthrough().parse(body).version;
        if (expected !== item!.version) return apiError(409, 'CONFLICT', 'Lịch vừa được cập nhật. Vui lòng tải lại.');
        next = structuredClone(item!);
        if (action === 'result') {
            const input = recruiterInterviewResultSchema.parse(body);
            if (next.status === 'cancelled' || next.invitationStatus !== 'accepted' || Date.parse(next.endTime) > Date.parse(now)) return apiError(409, 'CONFLICT', 'Chỉ ghi kết quả khi buổi phỏng vấn được xác nhận và đã kết thúc.');
            next.result = input.result; next.resultNote = input.note; next.status = 'completed'; historyAction = 'result_recorded';
        } else {
            if (next.status !== 'scheduled') return apiError(409, 'CONFLICT', 'Buổi phỏng vấn đã kết thúc.');
            if (action === 'cancel') { next.status = 'cancelled'; next.cancelReason = recruiterInterviewCancelSchema.parse(body).reason; historyAction = 'cancelled'; }
            else if (action === 'send-invitation') {
                if (!['draft', 'pending'].includes(next.invitationStatus)) return apiError(409, 'CONFLICT', 'Hãy đổi lịch trước khi gửi yêu cầu xác nhận mới.');
                if (next.invitationStatus === 'draft') next.invitationRevision++;
                next.invitationStatus = 'pending'; historyAction = 'invitation_sent';
            } else {
                const input = recruiterInterviewUpdateSchema.parse(body);
                const changed = (['startTime', 'endTime', 'timezone', 'round', 'mode', 'meetingUrl', 'location'] as const).some(field => input[field] !== undefined && input[field] !== next[field]);
                Object.assign(next, input);
                if (changed && next.invitationStatus !== 'draft') {
                    next.invitationStatus = 'pending'; next.invitationRevision++; historyAction = 'rescheduled';
                    delete next.declineReason;
                }
                if (next.mode === 'online') delete next.location; else delete next.meetingUrl;
            }
        }
        next.version++; next.updatedAt = now;
    }
    if (Date.parse(next.endTime) <= Date.parse(next.startTime) || (next.mode === 'online' && !next.meetingUrl) || (next.mode === 'offline' && !next.location)) return apiError(422, 'VALIDATION_FAILED', 'Thời gian hoặc hình thức chưa hợp lệ.');
    if (action !== 'cancel' && action !== 'result' && Date.parse(next.startTime) <= Date.parse(now)) return apiError(422, 'VALIDATION_FAILED', 'Lịch phỏng vấn phải bắt đầu trong tương lai.');
    if (next.status === 'scheduled' && !['draft', 'declined'].includes(next.invitationStatus) && store.items.some(other => other.id !== next.id && other.status === 'scheduled' && !['draft', 'declined'].includes(other.invitationStatus) && Date.parse(other.startTime) < Date.parse(next.endTime) && Date.parse(other.endTime) > Date.parse(next.startTime) && other.applicationId === next.applicationId)) return apiError(409, 'INTERVIEW_TIME_CONFLICT', 'Trùng lịch phỏng vấn của ứng viên.');
    if ((!id || action === 'send-invitation') && next.invitationStatus === 'pending') {
        const applicationResponse = await mockJobApplicationDetail(user, next.applicationId, 'detail');
        if (!applicationResponse.ok) return applicationResponse;
        const applicant: components['schemas']['JobApplicant'] = await applicationResponse.json();
        if (!['shortlisted', 'interview_scheduled'].includes(applicant.status)) return apiError(409, 'CONFLICT', 'Hồ sơ không còn ở bước phù hợp.');
        if (applicant.status === 'shortlisted') {
            const moved = await updateMockJobApplicantStatus(user, applicant.id, { version: applicant.version, status: 'interview_scheduled' });
            if (!moved.ok) return moved;
        }
    }
    if (item) Object.assign(item, next); else store.items.push(next);
    store.history.push({ id: randomUUID(), interviewId: next.id, actorId: user.id, action: historyAction, before, after: structuredClone(next), createdAt: now });
    if (key) store.keys.set(key, { fingerprint, item: structuredClone(next) });
    return reply(next, id ? 200 : 201);
}
