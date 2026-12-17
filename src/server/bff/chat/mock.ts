import { randomUUID } from "node:crypto";
import type { components } from "@/lib/api/generated/schema";
import { chatFixtures } from "@/mocks/fixtures/chat";
import { mockInterviewNow, mockInterviewWorkspace } from "../interviews/mock-store";
import { getRecruiterMockStore } from "../recruiter/mock-store";
import { mockApplicationStatus, mockJobApplicationDetail } from "../recruiter/mock-job-applicants";
import { apiError } from "../responses";
import type { ChatRequest } from "./service";

type Thread = ReturnType<typeof chatFixtures>[number];
type User = components["schemas"]["User"];
type Store = { threads: Thread[]; listeners: Map<string, Set<() => void>> };
const shared = globalThis as typeof globalThis & { chatMock?: Store };
const store: Store = shared.chatMock ??= { threads: chatFixtures(), listeners: new Map() };

type Interview = components["schemas"]["RecruiterInterview"];
type Update = components["schemas"]["ChatInterviewUpdate"];

export function publishMockInterview(item: Interview, eventType: Update["eventType"], actor: string) {
    if (item.invitationStatus === "draft") return;
    const thread = store.threads.find(({ conversation: c }) => (c.applicationId === item.applicationId ||
        c.contexts?.some(job => job.applicationId === item.applicationId)) &&
        c.candidateId === item.candidate?.id && c.companyId === item.company?.id);
    if (!thread) return;
    const { conversation: c, messages, read } = thread;
    const responded = eventType === "interview.responded";
    if (actor !== (responded ? c.candidateId : c.recruiterId) || c.blockedByCandidate || view(thread, actor).status === "CLOSED") return;
    const { id, version, invitationRevision, startTime, endTime, timezone, mode, location, meetingUrl, round } = item;
    const clientMessageId = `iv:${id}:${version}`;
    if (messages.some(message => message.clientMessageId === clientMessageId)) return;
    const status = item.status === "cancelled" ? "cancelled" : item.invitationStatus;
    const content = {
        "interview.invited": "Lời mời phỏng vấn",
        "interview.rescheduled": "Đã cập nhật lịch phỏng vấn",
        "interview.cancelled": "Đã hủy lịch phỏng vấn",
        "interview.responded": status === "accepted" ? "Ứng viên đã xác nhận lịch phỏng vấn" : "Ứng viên đã từ chối lịch phỏng vấn",
    }[eventType];
    messages.push({
        id: randomUUID(), conversationId: c.id, clientMessageId, senderId: "system", type: "system", content,
        createdAt: new Date(Math.max(Date.parse(mockInterviewNow()), Date.parse(messages.at(-1)?.createdAt ?? c.createdAt) + 1)).toISOString(),
        context: c.contexts?.find(job => job.applicationId === item.applicationId),
        interview: { interviewId: id, version, invitationRevision, eventType, status, startTime, endTime, timezone, mode, location, meetingUrl, round },
    });
    read.set(actor, (read.get(actor) ?? 0) + 1);
    for (const id of [c.recruiterId, c.candidateId]) store.listeners.get(id)?.forEach(callback => callback());
}

export function subscribeChat(id: string, callback: () => void) {
    const listeners = store.listeners.get(id) ?? new Set();
    store.listeners.set(id, listeners);
    listeners.add(callback);
    return { close: () => {
        listeners.delete(callback);
        if (!listeners.size) store.listeners.delete(id);
    } };
}

function view({ conversation: c, messages, read }: Thread, userId: string): components["schemas"]["ConversationResponse"] {
    const partner = userId === c.candidateId ? c.recruiterId : c.candidateId;
    const last = messages.at(-1);
    const withdrawn = (c.contexts ?? [c]).every(job => mockApplicationStatus(job.applicationId) === "withdrawn");
    return {
        ...c, viewerId: userId, status: withdrawn ? "CLOSED" : c.status,
        updatedAt: last?.createdAt ?? c.createdAt, partnerOnline: store.listeners.has(partner),
        lastMessage: last && { id: last.id, senderId: last.senderId, preview: last.content.slice(0, 120), createdAt: last.createdAt },
        unreadCount: messages.length - (read.get(userId) ?? 0),
        myLastReadMessageId: messages[(read.get(userId) ?? 0) - 1]?.id,
        partnerLastReadMessageId: messages[(read.get(partner) ?? 0) - 1]?.id,
    };
}

const ok = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const invalid = () => apiError(400, "VALIDATION_FAILED", "Mã tin nhắn không hợp lệ.");
function page<T extends { id: string }>(rows: T[], limit: number) {
    const items = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    return ok({ items, hasMore, nextCursor: hasMore ? items.at(-1)?.id : null });
}

async function start(user: User, applicationId: string) {
    const response = await mockJobApplicationDetail(user, applicationId, "detail");
    if (!response.ok) return response;
    const app: components["schemas"]["JobApplicant"] = await response.json();
    if (app.status === "withdrawn") return apiError(400, "APPLICATION_CLOSED", "Hồ sơ đã đóng.");
    const job = getRecruiterMockStore().jobs.find(j => j.id === app.jobId)!;
    const source = { applicationId, jobId: job.id, jobTitle: job.title };
    const existing = store.threads.find(t => t.conversation.companyId === job.company.id &&
        t.conversation.candidateId === app.applicantId && t.conversation.recruiterId === user.id);
    if (existing) {
        const c = existing.conversation;
        c.contexts ??= [{ applicationId: c.applicationId, jobId: c.jobId, jobTitle: c.snapshot.jobTitle }];
        if (!c.contexts.some(ctx => ctx.applicationId === applicationId)) c.contexts.push(source);
        return existing;
    }
    const now = new Date().toISOString();
    const thread: Thread = {
        conversation: {
            id: randomUUID(), applicationId, contexts: [source], candidateId: app.applicantId, recruiterId: user.id,
            companyId: job.company.id, jobId: job.id, status: "PENDING_REPLY", blockedByCandidate: false,
            snapshot: { companyName: job.company.name, jobTitle: job.title, candidateName: app.fullName || "Ứng viên" },
            pendingReplyRemaining: 3, partnerOnline: false, unreadCount: 0,
            createdAt: now, updatedAt: now, expireAt: new Date(Date.now() + 90 * 86400000).toISOString(),
        },
        messages: [], read: new Map(),
    };
    store.threads.push(thread);
    return thread;
}

type Batch = components["schemas"]["BulkMessageRequest"];
type BatchResult = components["schemas"]["BulkMessageResult"];
const batches = new Map<string, { payload: string; result: Promise<BatchResult> }>();

async function submitBatch(user: User, body: Batch, attachedJob?: { jobId: string; title: string }): Promise<BatchResult> {
    const results: BatchResult["results"] = [];
    const groups = new Map<string, components["schemas"]["JobApplicant"][]>();
    for (const applicationId of new Set(body.applicationIds)) {
        const response = await mockJobApplicationDetail(user, applicationId, "detail");
        if (!response.ok) {
            results.push({ applicationId, status: "FAILED", reason: "APPLICATION_NOT_FOUND" });
            continue;
        }
        const app: components["schemas"]["JobApplicant"] = await response.json();
        groups.set(app.applicantId, [...groups.get(app.applicantId) ?? [], app]);
    }
    for (const [candidateId, apps] of groups) {
        const eligible = apps.filter(app => app.status !== "withdrawn");
        const applicationId = (eligible[0] ?? apps[0]).id;
        const content = body.content.replaceAll("{{candidateName}}", () => eligible[0]?.fullName || "bạn");
        const result = content.length > 2000 ? apiError(400, "MESSAGE_TOO_LONG", "Tin nhắn quá dài.") :
            await resolveChat(user, { action: "start", body: { applicationId, content, clientMessageId: randomUUID() } }, null);
        const data = await result.json();
        if (!result.ok) {
            results.push({ applicationId, candidateId, status: "FAILED", reason: data.error.code });
            continue;
        }
        const conversationId = data.conversation.id;
        const message = store.threads.find(t => t.conversation.id === conversationId)?.messages.find(m => m.id === data.message.id);
        if (message && attachedJob) message.attachedJob = attachedJob;
        for (const app of eligible.slice(1)) await start(user, app.id);
        results.push({ applicationId, candidateId, status: "SENT", conversationId, messageId: data.message.id });
    }
    const totalApplications = body.applicationIds.length;
    const successCount = results.filter(row => row.status === "SENT").length;
    return { clientRequestId: body.clientRequestId, totalApplications, totalCandidates: groups.size,
        duplicatesRemoved: totalApplications - results.length, successCount, failedCount: results.length - successCount, results };
}

async function mockBulk(user: User, body: Batch) {
    const key = user.id + ":" + body.clientRequestId;
    const payload = JSON.stringify(body);
    const previous = batches.get(key);
    if (previous) return previous.payload === payload ? ok(await previous.result)
        : apiError(409, "BULK_REQUEST_CONFLICT", "Mã đợt gửi đã được sử dụng.");
    const workspace = getRecruiterMockStore();
    const companyId = workspace.workspaces.get(user.id)?.companyId ?? user.companyId;
    const job = workspace.jobs.find(job => job.id === body.attachedJobId && job.company.id === companyId &&
        job.status === "open" && (!job.applicationDeadline || Date.parse(job.applicationDeadline) > Date.now()));
    if (body.attachedJobId && !job) return apiError(400, "INVALID_JOB_ATTACHMENT", "Tin không hợp lệ.");
    const result = submitBatch(user, body, job && { jobId: job.id, title: job.title });
    batches.set(key, { payload, result });
    return ok(await result);
}

export async function mockChat(user: User, input: ChatRequest, scenario: string | null) {
    await new Promise(resolve => setTimeout(resolve, scenario === "slow" ? 1800 : 200));
    if (scenario === "error") return apiError(503, "SERVICE_UNAVAILABLE", "Dịch vụ tạm thời gián đoạn.");
    if (scenario === "forbidden") return apiError(403, "FORBIDDEN", "Không có quyền truy cập.");
    if (input.action === "bulk") return mockBulk(user, input.body);
    return resolveChat(user, input, scenario);
}

async function resolveChat(user: User, input: Exclude<ChatRequest, { action: "bulk" }>, scenario: string | null) {
    const mine = store.threads.filter(({ conversation: c }) =>
        user.id === (user.role === "candidate" ? c.candidateId : c.recruiterId));
    if (input.action === "list" || input.action === "unread") {
        const rows = scenario === "empty" ? [] : mine.map(t => view(t, user.id)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        if (input.action === "unread") return ok({
            totalUnreadMessages: rows.reduce((n, c) => n + c.unreadCount, 0),
            unreadConversations: rows.filter(c => c.unreadCount).length,
        });
        const offset = input.cursor ? rows.findIndex(c => c.id === input.cursor) + 1 : 0;
        return input.cursor && !offset ? invalid() : page(rows.slice(offset), input.limit);
    }

    const thread = input.action === "start" ? await start(user, input.body.applicationId) : mine.find(t => t.conversation.id === input.id);
    if (thread instanceof Response) return thread;
    if (!thread || (input.action === "start" && user.id !== thread.conversation.recruiterId))
        return apiError(404, "NOT_FOUND", "Không tìm thấy hội thoại.");
    const { conversation: c, messages, read } = thread;
    const partner = user.id === c.candidateId ? c.recruiterId : c.candidateId;
    const notify = () => store.listeners.get(partner)?.forEach(callback => callback());
    if (input.action === "detail") return ok(view(thread, user.id));
    if (input.action === "history") {
        if (messages.some(message => message.interview)) mockInterviewWorkspace(c.companyId, c.recruiterId);
        const cursor = input.after ?? input.before;
        const index = cursor ? messages.findIndex(m => m.id === cursor) : messages.length;
        if (index < 0) return invalid();
        return page(input.after ? messages.slice(index + 1) : messages.slice(0, index).reverse(), input.limit);
    }
    if (input.action === "read") {
        const index = messages.findIndex(m => m.id === input.body.lastReadMessageId);
        if (index < 0) return invalid();
        read.set(user.id, Math.max(index + 1, read.get(user.id) ?? 0));
        notify();
        return ok(view(thread, user.id));
    }
    let sent = messages.find(m => m.senderId === user.id && m.clientMessageId === input.body.clientMessageId);
    if (!sent) {
        if (view(thread, user.id).status === "CLOSED") return apiError(400, "CONVERSATION_CLOSED", "Hội thoại đã đóng.");
        if (c.blockedByCandidate) return apiError(403, "CHAT_BLOCKED", "Hội thoại đã bị chặn.");
        if (c.status === "PENDING_REPLY" && user.role === "recruiter" && !c.pendingReplyRemaining)
            return apiError(429, "CHAT_AWAITING_CANDIDATE_REPLY", "Cần chờ ứng viên trả lời.");
        if (user.role === "candidate") c.status = "ACTIVE";
        c.pendingReplyRemaining = c.status === "ACTIVE" ? 3 : c.pendingReplyRemaining - 1;
        sent = { clientMessageId: input.body.clientMessageId, content: input.body.content, id: randomUUID(),
            conversationId: c.id, senderId: user.id, type: "text", createdAt: new Date().toISOString() };
        if (input.action === "start") sent.context = c.contexts?.find(job => job.applicationId === input.body.applicationId);
        messages.push(sent);
        read.set(user.id, messages.length);
        notify();
    }
    return ok(input.action === "start" ? { conversation: view(thread, user.id), message: sent } : sent, 201);
}
