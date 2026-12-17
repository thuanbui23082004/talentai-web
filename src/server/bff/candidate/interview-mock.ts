import type { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';
import { candidateInterviewQuerySchema, candidateInterviewResponseSchema } from '@/lib/api/candidate-interview-schemas';
import { mockCandidateInterviews } from '@/mocks/fixtures/candidate-interviews';
import { publishMockInterview } from '../chat/mock';
import { apiError } from '../responses';
import { randomUUID } from 'node:crypto';
import { findCandidateInterviewWorkspace, listOwnedMockInterviews, mockInterviewNow } from '../interviews/mock-store';

type Item = components['schemas']['CandidateInterview'];
type Store = { items: Item[]; keys: Map<string, { fingerprint: string; item: Item }> };
const globals = globalThis as typeof globalThis & { candidateInterviewStores?: Map<string, Store> };
export function candidateInterviewStores() { return globals.candidateInterviewStores ??= new Map<string, Store>(); }
const reply = (value: unknown) => Response.json(value, { headers: { 'Cache-Control': 'private, no-store' } });
const localDate = (value: string, timezone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value));
export async function handleCandidateInterviewMock(request: Request, userId: string, context: { id?: string; query?: z.output<typeof candidateInterviewQuerySchema>; body?: z.output<typeof candidateInterviewResponseSchema> }) {
    const stores = candidateInterviewStores();
    if (!stores.has(userId)) stores.set(userId, { items: structuredClone(mockCandidateInterviews), keys: new Map() });
    const store = stores.get(userId)!; const { id, query, body } = context;
    const now = mockInterviewNow();
    const scenario = request.headers.get('x-mock-scenario');
    if (scenario === 'slow') await new Promise(resolve => setTimeout(resolve, 1500));
    if (scenario === 'error') return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể tải lịch phỏng vấn.');
    if (query) {
        const owned = listOwnedMockInterviews(userId);
        const all = [...owned, ...store.items.filter(item => !owned.some(linked => linked.id === item.id))];
        const rows = (scenario === 'empty' ? [] : all).filter(item => item.invitationStatus !== 'draft' && (!query.applicationId || item.applicationId === query.applicationId) && (!query.jobId || item.jobId === query.jobId) && (!query.status || item.status === query.status) && (!query.invitationStatus || item.invitationStatus === query.invitationStatus) && (!query.from || localDate(new Date(Date.parse(item.endTime) - 1).toISOString(), query.timezone) >= query.from) && (!query.to || localDate(item.startTime, query.timezone) <= query.to)).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
        return reply({ items: rows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize), meta: { page: query.page, pageSize: query.pageSize, totalItems: rows.length, totalPages: Math.ceil(rows.length / query.pageSize) } });
    }
    const workspace = id ? findCandidateInterviewWorkspace(userId, id) : undefined;
    const item = (workspace?.items ?? store.items).find(item => item.id === id && item.invitationStatus !== 'draft');
    if (!item) return apiError(404, 'NOT_FOUND', 'Không tìm thấy lời mời phỏng vấn.');
    if (!body) return reply(item);
    const key = request.headers.get('Idempotency-Key'); const fingerprint = JSON.stringify({ id, body });
    if (key && store.keys.has(key)) { const saved = store.keys.get(key)!; return saved.fingerprint === fingerprint ? reply(saved.item) : apiError(409, 'IDEMPOTENCY_KEY_REUSED', 'Yêu cầu đã thay đổi.'); }
    if (body.version !== item.version) return apiError(409, 'STALE_VERSION', 'Lịch đã được cập nhật.');
    if (body.invitationRevision !== item.invitationRevision) return apiError(409, 'STALE_INVITATION', 'Lời mời đã được thay đổi.');
    if (item.status !== 'scheduled' || Date.parse(item.endTime) <= Date.parse(now)) return apiError(409, 'INTERVIEW_RESPONSE_CLOSED', 'Lời mời không còn nhận phản hồi.');
    if (item.invitationStatus !== 'pending') return apiError(409, 'INTERVIEW_ALREADY_RESPONDED', 'Bạn đã phản hồi lời mời này.');
    const before = structuredClone(item);
    item.invitationStatus = body.response; item.version++; item.updatedAt = now;
    if (body.response === 'declined') item.declineReason = body.reason;
    if (workspace) publishMockInterview(item, 'interview.responded', userId);
    workspace?.history.push({ id: randomUUID(), interviewId: item.id, actorId: userId, action: 'responded', before, after: structuredClone(item), createdAt: now });
    if (key) store.keys.set(key, { fingerprint, item: structuredClone(item) });
    return reply(item);
}
