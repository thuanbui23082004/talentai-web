import { Client } from "@stomp/stompjs";
import { z } from "zod";

const envelopeSchema = z.object({
    recipientId: z.string().min(1),
    notification: z.object({ id: z.string().min(1) }),
});

export type Channel = "notifications" | "chat";

const chatEvent = z.object({
    eventType: z.enum(["MESSAGE_CREATED", "READ_RECEIPT", "CONVERSATION_CLOSED", "BLOCK_STATE_CHANGED"]),
    conversationId: z.string().min(1).max(64),
});

export function socketUrl(apiUrl: string, channel: Channel) {
    const url = new URL(apiUrl);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash)
        throw new Error("Invalid gateway URL");
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = `/ws/${channel}`;
    return url.href;
}

/** One authenticated upstream connection. HTTP reconnects own token renewal; STOMP never reuses an old token. */
export function connectSocket(options: {
    channel: Channel;
    apiUrl: string;
    accessToken: string;
    userId: string;
    signal: AbortSignal;
    onChange: () => void;
    onClose: () => void;
}) {
    const url = socketUrl(options.apiUrl, options.channel);
    if (typeof WebSocket === "undefined") throw new Error("Realtime requires Node.js 22 or newer");
    let settled = false;
    let closed = false;
    let resolveReady: () => void;
    let rejectReady: (error: Error) => void;
    const ready = new Promise<void>((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
    });

    const client = new Client({
        webSocketFactory: () => new WebSocket(url, ["v12.stomp"]),
        connectHeaders: { Authorization: `Bearer ${options.accessToken}` },
        connectionTimeout: 10_000,
        reconnectDelay: 0,
        heartbeatIncoming: 10_000,
        heartbeatOutgoing: 10_000,
        discardWebsocketOnCommFailure: true,
        // CONNECT contains a credential. Never log STOMP frames or upstream error bodies.
        debug: () => {},
        onConnect: () => {
            if (closed) return;
            client.subscribe(`/user/queue/${options.channel}`, message => {
                if (closed || options.signal.aborted || message.body.length > 65_536) return;
                try {
                    const data: unknown = JSON.parse(message.body);
                    if (options.channel === "chat") {
                        if (chatEvent.safeParse(data).success) options.onChange();
                        return;
                    }
                    const event = envelopeSchema.safeParse(data);
                    if (event.success && event.data.recipientId === options.userId) options.onChange();
                } catch {
                    // Invalid upstream messages never reach the browser or mutate its cache.
                }
            });
            settled = true;
            resolveReady();
        },
        onStompError: () => close(),
        onWebSocketError: () => close(),
        onWebSocketClose: () => close(),
    });

    function close() {
        if (closed) return;
        closed = true;
        clearTimeout(handshakeTimeout);
        options.signal.removeEventListener("abort", close);
        if (!settled) {
            settled = true;
            rejectReady(new Error("Realtime socket unavailable"));
        }
        void client.deactivate({ force: true }).catch(() => {});
        options.onClose();
    }

    // Covers a broker that upgrades the socket but never completes STOMP CONNECT.
    const handshakeTimeout = setTimeout(close, 12_000);
    void ready.then(() => clearTimeout(handshakeTimeout), () => clearTimeout(handshakeTimeout));
    options.signal.addEventListener("abort", close, { once: true });
    if (options.signal.aborted) close();
    else client.activate();

    return { ready, close };
}
