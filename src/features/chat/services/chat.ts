import { apiClient } from "@/lib/api/client";
import { toApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/generated/schema";
import type { BulkRequest, MessagePage, Outgoing } from "../types";

function value<T>({ data, error, response }: { data?: T; error?: components["schemas"]["ApiError"]; response: Response }): T {
    if (!data) throw toApiError(response.status, error);
    return data;
}

export async function listConversations(cursor?: string, signal?: AbortSignal) {
    return value(await apiClient.GET("/conversations", { params: { query: { cursor, limit: 50 } }, signal }));
}

export async function sendBulkMessages(body: BulkRequest) {
    return value(await apiClient.POST("/conversations/bulk-messages", { body }));
}

export async function findConversation(candidateId: string, companyId?: string) {
    let cursor: string | undefined;
    do {
        const page = await listConversations(cursor);
        const existing = page.items.find(c => c.candidateId === candidateId && (!companyId || c.companyId === companyId));
        if (existing) return existing;
        if (!page.hasMore || !page.nextCursor || page.nextCursor === cursor) return;
        cursor = page.nextCursor;
    } while (cursor);
}

export async function unreadCount(signal: AbortSignal) {
    return value(await apiClient.GET("/conversations/unread-count", { signal }));
}

export async function getConversation(id: string, signal: AbortSignal) {
    return value(await apiClient.GET("/conversations/{id}", { params: { path: { id } }, signal }));
}

export async function getMessages(id: string, query: { before?: string; after?: string }, signal: AbortSignal) {
    return value(await apiClient.GET("/conversations/{id}/messages", { params: { path: { id }, query }, signal }));
}

// The first page is newest-first. Reconnect deltas arrive oldest-first and may span multiple pages.
export async function syncMessages(id: string, cached: MessagePage | undefined, signal: AbortSignal): Promise<MessagePage> {
    let after = cached?.items.at(-1)?.id;
    if (!cached || !after) {
        const page = await getMessages(id, {}, signal);
        return { ...page, items: page.items.toReversed() };
    }
    const items = new Map(cached.items.map(message => [message.id, message]));
    while (after) {
        const page = await getMessages(id, { after }, signal);
        for (const message of page.items) items.set(message.id, message);
        if (!page.hasMore || !page.nextCursor || page.nextCursor === after) break;
        after = page.nextCursor;
    }
    return { ...cached, items: [...items.values()] };
}

export async function markRead(id: string, lastReadMessageId: string) {
    return value(await apiClient.PATCH("/conversations/{id}/read", { params: { path: { id } }, body: { lastReadMessageId } }));
}

export async function sendMessage(id: string, body: Outgoing) {
    return value(await apiClient.POST("/conversations/{id}/messages", { params: { path: { id } }, body }));
}

export async function startConversation(applicationId: string, message: Outgoing) {
    return value(await apiClient.POST("/conversations", { body: { applicationId, ...message } }));
}
