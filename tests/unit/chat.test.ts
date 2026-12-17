import { afterEach, expect, it, vi } from "vitest";
import { Client, type IMessage, type IFrame } from "@stomp/stompjs";
import { handleChat } from "@/server/bff/chat/service";
import { connectSocket, socketUrl } from "@/server/bff/realtime/stomp-connection";
import { csrfTokenFor } from "@/server/bff/auth/cookies";
import { chatFixtures } from "@/mocks/fixtures/chat";
import { lockedReason, partner, sendError } from "@/features/chat/presentation";
import bulk from "../../contracts/examples/chat-bulk.json";
import { deliveryReason, groupRecipients, templates } from "@/features/chat/bulk-messaging";
import { bulkBody, bulkResult } from "@/lib/api/chat-schemas";
import { findConversation, syncMessages } from "@/features/chat/services/chat";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { chatDestination } from "@/features/notifications/destination";
import { messageContent } from "@/features/chat/schemas/message";
import sample from "../../contracts/examples/chat.json";
import invitation from "../../contracts/examples/chat-interview.json";
import { message } from "@/lib/api/chat-schemas";
import { interviewCards, interviewEventLabel } from "@/features/chat/interviews";

const gateway = "http://gateway.test/api/v1";
const recruiter = { role: "recruiter", id: sample.recruiterId } as const;
const candidate = { role: "candidate", id: sample.candidateId } as const;
const request = (path = "", method = "GET", body?: unknown, csrf = true) =>
    new Request("http://localhost/api/bff/conversations" + path, {
        method, headers: { cookie: "access_token=private", "x-csrf-token": csrf ? csrfTokenFor({ access: "private" }) : "" },
        body: JSON.stringify(body),
    });

function network(data: unknown, role = "RECRUITER", status = 200) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async url => {
        if (String(url).endsWith("/auth/me")) return Response.json({ success: true, data: { profile: {
            id: role === "CANDIDATE" ? candidate.id : recruiter.id,
            email: "test@example.test", displayName: "Demo", status: "ACTIVE", roles: [role],
        } } });
        return Response.json(data, { status });
    });
}
afterEach(() => vi.restoreAllMocks());

it("passes published interview details, removes unsafe links and keeps plain system messages readable", async () => {
    const unsafe = { ...invitation.interview, meetingUrl: "javascript:alert(1)", resultNote: "private" };
    network({ items: [invitation, { ...invitation, interview: unsafe },
        { ...invitation, interview: { ...unsafe, timezone: "invalid" } }, { ...invitation, interview: null }], hasMore: false });
    const response = await handleChat(request("/chat-3/messages"), gateway);
    expect(response.status).toBe(200);
    const { items } = await response.json();
    expect(items[0]).toEqual(invitation);
    expect(items[1].interview).toEqual({ ...invitation.interview, meetingUrl: null });
    for (const item of items.slice(2)) {
        expect(item.content).toBe(invitation.content);
        expect(item.interview).toBeUndefined();
    }
});

it("keeps one current card per interview across old pages, delayed updates and multiple rounds", () => {
    const event = (changes: Partial<typeof invitation.interview>) =>
        message.parse({ ...invitation, interview: { ...invitation.interview, ...changes } });
    const original = event({});
    const edited = event({ version: 1, invitationRevision: 2, eventType: "interview.rescheduled" });
    const accepted = event({ version: 2, invitationRevision: 2, status: "accepted", eventType: "interview.responded" });
    const cancelled = event({ version: 3, invitationRevision: 2, status: "cancelled", eventType: "interview.cancelled" });
    const other = event({ interviewId: "91000000-0000-4000-8000-000000000002" });
    expect(interviewCards([original, accepted]).get(accepted.interview!)).toEqual(accepted.interview);
    const cards = interviewCards([original, edited, other, cancelled, accepted]);
    expect(cards.size).toBe(2);
    expect(cards.get(edited.interview!)).toEqual(cancelled.interview);
    expect(cards.get(other.interview!)).toEqual(other.interview);
    expect(interviewEventLabel(accepted.interview!)).toBe("Ứng viên đã xác nhận lịch phỏng vấn");
    expect(interviewCards([{ ...original, type: "text" }]).size).toBe(0);
});

it("subscribes to the private chat queue and only forwards valid changes", async () => {
    vi.spyOn(Client.prototype, "activate").mockImplementation(function (this: Client) {
        expect(this.connectHeaders).toEqual({ Authorization: "Bearer private" });
        this.onConnect({} as IFrame);
    });
    const subscribe = vi.spyOn(Client.prototype, "subscribe").mockReturnValue({ id: "test", unsubscribe: vi.fn() });
    const onChange = vi.fn();
    const abort = new AbortController();
    const socket = connectSocket({ channel: "chat", apiUrl: gateway, accessToken: "private", userId: candidate.id,
        signal: abort.signal, onChange, onClose: vi.fn() });
    await socket.ready;
    const [queue, receive] = subscribe.mock.calls[0];
    expect(queue).toBe("/user/queue/chat");
    const event = (eventType: string) => receive({ body: JSON.stringify({ eventType, conversationId: "chat-1" }) } as IMessage);
    event("TYPING");
    receive({ body: "invalid" } as IMessage);
    expect(onChange).not.toHaveBeenCalled();
    event("MESSAGE_CREATED");
    event("READ_RECEIPT");
    event("CONVERSATION_CLOSED");
    event("BLOCK_STATE_CHANGED");
    abort.abort();
    event("MESSAGE_CREATED");
    expect(onChange).toHaveBeenCalledTimes(4);
});

it("forwards the start, send and read payloads once and validates the unwrapped Chat Service DTOs", async () => {
    const message = chatFixtures()[0].messages[0];
    const { clientMessageId, content } = message;
    const cases = [
        { method: "POST", path: "", body: { applicationId: sample.applicationId, clientMessageId, content }, data: { conversation: sample, message }, status: 201 },
        { method: "POST", path: "/chat-1/messages", body: { clientMessageId, content }, data: message, status: 201 },
        { method: "PATCH", path: "/chat-1/read", body: { lastReadMessageId: message.id }, data: sample, status: 200 },
    ];
    for (const { method, path, body, data, status } of cases) {
        const fetch = network(data, "RECRUITER", status);
        const response = await handleChat(request(path, method, body), gateway);
        expect(response.status).toBe(status);
        expect(await response.json()).toEqual(data);
        expect(fetch.mock.calls.filter(([url]) => String(url) === gateway + "/conversations" + path)).toHaveLength(1);
        expect(fetch.mock.calls.at(-1)?.[1]).toMatchObject({ method, body: expect.any(String) });
        expect(JSON.parse(String(fetch.mock.calls.at(-1)?.[1]?.body))).toEqual(body);
    }
});

it("keeps tokens server-side and forwards the allowed paths only", async () => {
    const fetch = network({ items: [{ ...sample, internal: "private" }], hasMore: false });
    const response = await handleChat(request("?limit=5"), gateway);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [sample], hasMore: false });
    const [url, init] = fetch.mock.calls.at(-1)!;
    expect(url).toBe(gateway + "/conversations?limit=5");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer private");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(socketUrl("https://gateway.test/api/v1", "chat")).toBe("wss://gateway.test/ws/chat");
    expect(socketUrl(gateway, "notifications")).toBe("ws://gateway.test/ws/notifications");
});

it("rejects anonymous sessions, admin access, CSRF, candidate initiation and invalid cursors", async () => {
    expect((await handleChat(new Request(request().url), gateway)).status).toBe(401);
    const fetch = network({}, "ADMIN");
    for (const path of ["", "/stream", "/unread-count"]) expect((await handleChat(request(path), gateway)).status).toBe(403);
    network({}, "CANDIDATE");
    expect((await handleChat(request("", "POST", {}), gateway)).status).toBe(403);
    expect((await handleChat(request("/chat-1/read", "PATCH", {}, false), gateway)).status).toBe(403);
    for (const path of ["/chat-1/messages?before=1&after=2", "?limit=51", "?limit=1&limit=2", "/chat-1/report", "/chat-1/messages?userId=someone"])
        expect((await handleChat(request(path), gateway)).status).toBe(400);
    expect(fetch.mock.calls.every(([url]) => String(url).endsWith("/auth/me"))).toBe(true);
});

it("rejects foreign conversations and masks raw upstream failures while preserving the reply limit", async () => {
    network(sample, "RECRUITER");
    expect((await handleChat(request("/another"), gateway)).status).toBe(503);
    network({ ...sample, recruiterId: candidate.id });
    expect((await handleChat(request("/chat-1"), gateway)).status).toBe(503);
    network({ error: { code: "CHAT_AWAITING_CANDIDATE_REPLY", message: "private" } }, "RECRUITER", 429);
    const result = await handleChat(request("/chat-1/messages", "POST", { clientMessageId: "key", content: "Xin chào" }), gateway);
    expect(result.status).toBe(429);
    const body = await result.json();
    expect(body.error.code).toBe("CHAT_AWAITING_CANDIDATE_REPLY");
    expect(JSON.stringify(body)).not.toContain("private");
    expect(sendError(new ApiError("private", 429, body))).toContain("chờ ứng viên");
});

it("returns a single notification signal without message text and closes the mock subscription", async () => {
    network({}, "CANDIDATE");
    const response = await handleChat(request("/stream"));
    const reader = response.body!.getReader();
    try {
        expect(new TextDecoder().decode((await reader.read()).value)).toBe('data: {"type":"chat.changed"}\n\n');
        network({});
        const result = await handleChat(request("/chat-1/messages", "POST", { clientMessageId: "live", content: "Riêng tư" }));
        expect(result.status).toBe(201);
        expect(new TextDecoder().decode((await reader.read()).value)).toBe('data: {"type":"chat.changed"}\n\n');
    } finally { await reader.cancel(); }
});

it("recovers multiple pages after a disconnect, deduplicates and preserves the history cursor", async () => {
    const { messages } = chatFixtures()[0];
    const pages = [
        { items: [messages[1], messages[0]], hasMore: true, nextCursor: messages[0].id },
        { items: [messages[2], messages[3]], hasMore: true, nextCursor: messages[3].id },
        { items: [messages[3], messages[4]], hasMore: false },
    ];
    const get = vi.spyOn(apiClient, "GET").mockImplementation(async () => ({ response: new Response(), data: pages.shift()! }));
    const signal = new AbortController().signal;
    const cached = await syncMessages(sample.id, undefined, signal);
    const updated = await syncMessages(sample.id, cached, signal);
    expect(updated.items).toEqual(messages.slice(0, 5));
    expect(updated.nextCursor).toBe(messages[0].id);
    expect(get.mock.calls.at(-1)?.[1]).toMatchObject({ params: { query: { after: messages[3].id } } });
});

it("identifies each partner, enforces read-only and pending states, validates text and safely links alerts", () => {
    const c = chatFixtures()[0].conversation;
    expect(partner(c, recruiter).name).toBe(c.snapshot.candidateName);
    expect(partner(c, candidate).name).toBe(c.snapshot.companyName);
    expect(lockedReason({ ...c, status: "CLOSED" }, candidate)).toBeTruthy();
    expect(lockedReason({ ...c, blockedByCandidate: true }, recruiter)).toBeTruthy();
    const pending = { ...c, status: "PENDING_REPLY" as const, pendingReplyRemaining: 0 };
    expect(lockedReason(pending, recruiter)).toBeTruthy();
    expect(lockedReason(pending, candidate)).toBeUndefined();
    for (const text of ["  ", "x".repeat(2001)]) expect(messageContent.safeParse(text).success).toBe(false);
    expect(messageContent.parse("x".repeat(2000))).toHaveLength(2000);
    const item = { id: "test", title: "Tin nhắn", isRead: false, type: "chat_message" as const, createdAt: c.createdAt };
    expect(chatDestination({ ...item, data: { conversationId: c.id } }, "candidate")).toBe("/candidate/messages?id=chat-1");
    expect(chatDestination({ ...item, data: { conversationId: "../admin" } }, "recruiter")).toBe("/recruiter/messages");
});

it("accepts a second application in the same company conversation and preserves its source", async () => {
    const context = { applicationId: crypto.randomUUID(), jobId: crypto.randomUUID(), jobTitle: "Java Backend" };
    const body = { applicationId: context.applicationId, clientMessageId: "second", content: "Chào bạn" };
    network({
        conversation: { ...sample, contexts: [...sample.contexts, context], viewerId: recruiter.id },
        message: { ...body, id: "second", conversationId: sample.id, type: "text", context,
            senderId: recruiter.id, createdAt: sample.createdAt },
    }, "RECRUITER", 201);
    const response = await handleChat(request("", "POST", body), gateway);
    expect(response.status).toBe(201);
    expect((await response.json()).message.context).toEqual(context);
    const mismatch = await handleChat(request("", "POST", { ...body, applicationId: sample.applicationId }), gateway);
    expect(mismatch.ok).toBe(false);
});

it("groups ten applications into seven user accounts, including rejected applications and excluding withdrawn ones", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
        id: String(i), applicantId: String(i % 7), fullName: "Cùng tên", jobTitle: "Vị trí " + i, status: "rejected" as const,
    }));
    const groups = groupRecipients([...rows, rows[0], { ...rows[1], id: "extra", applicantId: "extra", status: "withdrawn" }]);
    expect(groups.size).toBe(7);
    expect(groups.get("0")?.map(a => a.id)).toEqual(["0", "7"]);
    expect(groupRecipients(rows.filter(row => row.applicantId !== "0")).size).toBe(6);
    expect(templates.every(t => t.content.includes("{{candidateName}}") && messageContent.safeParse(t.content).success)).toBe(true);
});

it("finds the shared conversation by user and company even before a new application is linked", async () => {
    const thread = chatFixtures()[0].conversation;
    const page = { items: [thread], hasMore: false };
    const get = vi.spyOn(apiClient, "GET").mockResolvedValueOnce({
        data: { items: [{ ...thread, companyId: crypto.randomUUID() }], hasMore: true, nextCursor: "next" }, response: new Response(),
    }).mockResolvedValueOnce({ data: page, response: new Response() });
    expect(await findConversation(thread.candidateId, thread.companyId)).toEqual(thread);
    expect(get).toHaveBeenCalledTimes(2);
});

it("forwards the complete selection once and keeps per-application lookup errors separate from verified deliveries", async () => {
    const fetch = network(bulk.result);
    const response = await handleChat(request("/bulk-messages", "POST", bulk.request), gateway);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(bulk.result);
    const calls = fetch.mock.calls.filter(([url]) => String(url).endsWith("/conversations/bulk-messages"));
    expect(calls).toHaveLength(1);
    expect(JSON.parse(String(calls[0][1]?.body))).toEqual(bulk.request);
    expect(deliveryReason("CHAT_BLOCKED")).toContain("chặn");
    expect(deliveryReason("CHAT_AWAITING_CANDIDATE_REPLY")).toContain("giới hạn");
    expect(deliveryReason("PRIVATE_BACKEND_DETAIL")).not.toContain("PRIVATE");
});

it("checks the limit, CSRF, role and membership of bulk results", async () => {
    const fetch = network(null);
    for (const bad of [{ applicationIds: [] }, { content: " " }, { attachedJobId: "../jobs" },
        { applicationIds: Array(51).fill(sample.applicationId) }, { candidateId: sample.candidateId }]) {
        expect((await handleChat(request("/bulk-messages", "POST", { ...bulk.request, ...bad }), gateway)).status).toBe(400);
    }
    expect((await handleChat(request("/bulk-messages", "POST", bulk.request, false), gateway)).status).toBe(403);
    expect(fetch.mock.calls.every(([url]) => String(url).endsWith("/auth/me"))).toBe(true);
    fetch.mockRestore();
    network(null, "CANDIDATE");
    expect((await handleChat(request("/bulk-messages", "POST", bulk.request), gateway)).status).toBe(403);
    const schema = bulkResult(bulkBody.parse(bulk.request));
    for (const invalid of [{ clientRequestId: crypto.randomUUID() }, { successCount: 2 }, { totalCandidates: 3 },
        { results: bulk.result.results.map(row => ({ ...row, applicationId: crypto.randomUUID() })) }]) {
        expect(schema.safeParse({ ...bulk.result, ...invalid }).success).toBe(false);
    }
});

it.each([[409, "BULK_REQUEST_IN_PROGRESS"], [409, "BULK_REQUEST_CONFLICT"], [400, "INVALID_JOB_ATTACHMENT"],
    [429, "CHAT_RATE_LIMITED"]] as const)("preserves bulk response %i %s", async (status, code) => {
    network({ error: { code, message: "private" } }, "RECRUITER", status);
    const response = await handleChat(request("/bulk-messages", "POST", bulk.request), gateway);
    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(code);
});

it("preserves a public job attachment independently of the application context", () => {
    const attachedJob = { jobId: crypto.randomUUID(), title: "Vị trí mới" };
    const row = message.parse({ ...invitation, context: sample.contexts[0], attachedJob });
    expect(row.attachedJob).toEqual(attachedJob);
    expect(row.context?.jobId).not.toEqual(attachedJob.jobId);
});
