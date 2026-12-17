import { z } from "zod";
import { bulkBody, bulkResult, conversation, conversations, historyPage, message, readBody, sendBody, startBody, unread } from "@/lib/api/chat-schemas";
import { hasValidCsrf, isTrustedOrigin } from "../auth/cookies";
import { readRequestIdentity } from "../auth/session";
import { apiError } from "../responses";
import { handleChangeStream } from "../realtime/stream";
import { mockChat } from "./mock";

const cursor = z.string().min(1).max(64).optional();
const listQuery = z.strictObject({
    cursor: z.string().min(1).max(128).optional(), limit: z.coerce.number().int().min(1).max(50).default(20),
});
const messagesQuery = z.strictObject({
    before: cursor, after: cursor, limit: z.coerce.number().int().min(1).max(100).default(30),
}).refine(q => !(q.before && q.after));
const businessCodes = z.enum(["CHAT_BLOCKED", "CHAT_AWAITING_CANDIDATE_REPLY", "CHAT_RATE_LIMITED",
    "CHAT_FORBIDDEN", "INVALID_JOB_ATTACHMENT", "BULK_REQUEST_CONFLICT", "BULK_REQUEST_IN_PROGRESS",
    "CONVERSATION_CLOSED", "APPLICATION_CLOSED", "MESSAGE_TOO_LONG", "VALIDATION_FAILED"]);

async function parseRequest(request: Request, path: string, search: URLSearchParams) {
    const query = Object.fromEntries(search);
    const method = request.method;
    if (!path && method === "GET") return { action: "list", ...listQuery.parse(query) } as const;
    const [, id, resource] = /^\/([\w-]{1,64})(?:\/(messages|read))?$/.exec(path) ?? [];
    if (resource === "messages" && method === "GET") return { action: "history", id, ...messagesQuery.parse(query) } as const;
    if (search.size) return;
    if (path === "/bulk-messages") {
        if (method === "POST") return { action: "bulk", body: bulkBody.parse(await request.json()) } as const;
        return;
    }
    if (path === "/unread-count" && method === "GET") return { action: "unread" } as const;
    if (id && !resource && method === "GET") return { action: "detail", id } as const;
    if (!path && method === "POST") return { action: "start", body: startBody.parse(await request.json()) } as const;
    if (resource === "messages" && method === "POST") return { action: "send", id, body: sendBody.parse(await request.json()) } as const;
    if (resource === "read" && method === "PATCH") return { action: "read", id, body: readBody.parse(await request.json()) } as const;
}
export type ChatRequest = NonNullable<Awaited<ReturnType<typeof parseRequest>>>;

function parseResponse(input: ChatRequest, data: unknown, userId: string, recruiter: boolean) {
    const owned = conversation.refine(c => recruiter
        ? c.candidateId !== userId && (c.viewerId ?? c.recruiterId) === userId
        : c.candidateId === userId);
    switch (input.action) {
        case "bulk": return bulkResult(input.body).parse(data);
        case "unread": return unread.parse(data);
        case "list": return conversations.extend({ items: z.array(owned) }).parse(data);
        case "detail":
        case "read": return owned.refine(c => c.id === input.id).parse(data);
        case "history": return historyPage.refine(p => p.items.every(m => m.conversationId === input.id)).parse(data);
        case "send": return message.refine(m => m.conversationId === input.id && m.senderId === userId &&
            m.clientMessageId === input.body.clientMessageId).parse(data);
        case "start": return z.object({ conversation: owned, message }).refine(result =>
            (result.message.context
                ? result.message.context.applicationId === input.body.applicationId &&
                    result.conversation.contexts?.some(job => job.applicationId === input.body.applicationId &&
                        job.jobId === result.message.context?.jobId)
                : result.conversation.applicationId === input.body.applicationId) &&
            result.message.conversationId === result.conversation.id && result.message.senderId === userId &&
            result.message.clientMessageId === input.body.clientMessageId).parse(data);
    }
}

export async function handleChat(request: Request, apiUrl?: string) {
    const url = new URL(request.url);
    const path = url.pathname.slice("/api/bff/conversations".length);
    if (path === "/stream") return handleChangeStream(request, "chat", apiUrl);
    if (!isTrustedOrigin(request) || (request.method !== "GET" && !hasValidCsrf(request)))
        return apiError(403, "CSRF_TOKEN_INVALID", "Phiên thao tác không hợp lệ.");
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập.");
    const { user } = identity;
    const recruiter = user.role === "recruiter";
    if ((!recruiter && user.role !== "candidate") || ((!path || path === "/bulk-messages") && request.method === "POST" && !recruiter))
        return apiError(403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");

    const input = await parseRequest(request, path, url.searchParams).catch(() => undefined);
    if (!input || url.searchParams.size !== new Set(url.searchParams.keys()).size)
        return apiError(400, "VALIDATION_FAILED", "Yêu cầu không hợp lệ.");
    if (!apiUrl) return mockChat(user, input, request.headers.get("x-mock-scenario"));

    try {
        const response = await fetch(`${apiUrl.replace(/\/$/, "")}/conversations${path}${url.search}`, {
            method: request.method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(input.action === "bulk" ? 60_000 : 10_000),
            headers: { Authorization: `Bearer ${identity.access}`, "Content-Type": "application/json", Accept: "application/json" },
            body: "body" in input ? JSON.stringify(input.body) : undefined,
        });
        if (!response.ok) {
            if (response.status === 401) return apiError(401, "SESSION_EXPIRED", "Phiên đăng nhập đã hết hạn.");
            if (response.status === 404) return apiError(404, "NOT_FOUND", "Không tìm thấy hồ sơ hoặc cuộc trò chuyện.");
            if ([400, 403, 409, 429].includes(response.status)) {
                const error = await response.json().catch(() => null);
                const code = businessCodes.safeParse(error?.error?.code);
                const fallback = response.status === 409 ? "CONFLICT" : response.status === 429 ? "RATE_LIMITED" : response.status === 403 ? "FORBIDDEN" : "BAD_REQUEST";
                return apiError(response.status, code.success ? code.data : fallback, "Không thể thực hiện thao tác này.");
            }
            throw new Error("Chat service unavailable");
        }
        const result = parseResponse(input, await response.json(), user.id, recruiter);
        return Response.json(result, { status: response.status, headers: { "Cache-Control": "private, no-store" } });
    } catch {
        return apiError(503, "SERVICE_UNAVAILABLE", "Không thể kết nối dịch vụ tin nhắn.");
    }
}
