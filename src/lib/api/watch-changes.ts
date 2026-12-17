import { apiClient } from "@/lib/api/client";
import { readEventStream } from "@/lib/api/event-stream";
import { retryAfterSeconds } from "./retry-after";
import type { components } from "@/lib/api/generated/schema";

type ChangeEvent = components["schemas"]["NotificationChangeEvent" | "ChatChangeEvent"];

function pause(milliseconds: number, signal: AbortSignal) {
    return new Promise<void>(resolve => {
        function finish() {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        }
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        if (signal.aborted) finish();
    });
}

/** One loop per signed-in tab. API client owns cookie refresh; only this loop owns reconnects. */
export async function watchChanges(channel: "notifications" | "chat", options: {
    signal: AbortSignal;
    onChange: () => void;
    onConnectionChange: (connected: boolean) => void;
}) {
    const { signal } = options;
    const eventType: ChangeEvent["type"] = `${channel}.changed`;
    const path = channel === "chat" ? "/conversations/stream" : "/notifications/stream";
    let retryDelay = 1_000;
    while (!signal.aborted) {
        const opening = new AbortController();
        const timeout = setTimeout(() => opening.abort(), 20_000);
        try {
            const result = await apiClient.GET(path, {
                parseAs: "stream", signal: AbortSignal.any([signal, opening.signal]),
                headers: { Accept: "text/event-stream" }, cache: "no-store",
            });
            clearTimeout(timeout);
            if (signal.aborted) {
                await result.response.body?.cancel().catch(() => {});
                return;
            }
            if (!result.response.ok || !result.data || !result.response.headers.get("Content-Type")?.startsWith("text/event-stream")) {
                await result.response.body?.cancel().catch(() => {});
                if (result.response.status === 401 || result.response.status === 403) {
                    options.onConnectionChange(false);
                    return;
                }
                if (result.response.status === 429)
                    retryDelay = retryAfterSeconds(result.response.headers.get("Retry-After"), 60) * 1000;
                throw new Error("Event stream unavailable");
            }
            options.onConnectionChange(true);
            const connectedAt = Date.now();
            for await (const data of readEventStream(result.data)) {
                if (signal.aborted) return;
                try {
                    const event: unknown = JSON.parse(data);
                    if (typeof event === "object" && event !== null && "type" in event
                        && event.type === eventType)
                        options.onChange();
                } catch {
                    // Ignore malformed events; REST remains the source of content.
                }
            }
            if (Date.now() - connectedAt >= 30_000) retryDelay = 1_000;
        } catch {
            // A failed stream does not disable REST or expose network errors in the UI.
        } finally {
            clearTimeout(timeout);
        }
        if (signal.aborted) return;
        options.onConnectionChange(false);
        await pause(retryDelay, signal);
        retryDelay = Math.min(retryDelay * 2, 30_000);
    }
}
