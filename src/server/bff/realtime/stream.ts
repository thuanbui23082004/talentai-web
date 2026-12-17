import type { components } from "@/lib/api/generated/schema";
import { isTrustedOrigin, readAuthCookies } from "../auth/cookies";
import { readRequestIdentity } from "../auth/session";
import { AuthServiceError } from "../auth/service-error";
import { apiError } from "../responses";
import { connectSocket, type Channel } from "./stomp-connection";

const encoder = new TextEncoder();

/** The browser sees only a cache invalidation signal. Its HttpOnly token stays inside the BFF. */
export async function handleChangeStream(request: Request, channel: Channel, apiUrl?: string): Promise<Response> {
    const changeEvent: components["schemas"]["NotificationChangeEvent" | "ChatChangeEvent"] = { type: `${channel}.changed` };
    if (request.method !== "GET") return apiError(405, "BAD_REQUEST", "Phương thức không được hỗ trợ.");
    if (!isTrustedOrigin(request)) return apiError(403, "FORBIDDEN", "Nguồn kết nối không hợp lệ.");
    if (new URL(request.url).search) return apiError(422, "VALIDATION_FAILED", "Kết nối không nhận tham số.");

    try {
        const identity = await readRequestIdentity(request);
        if (!identity) {
            const cookies = readAuthCookies(request.headers.get("cookie"));
            return apiError(401, cookies.access || cookies.refresh ? "SESSION_EXPIRED" : "UNAUTHENTICATED", "Vui lòng đăng nhập.");
        }
        if (identity.user.role !== "candidate" && identity.user.role !== "recruiter" &&
            !(channel === "notifications" && identity.user.role === "admin"))
            return apiError(403, "FORBIDDEN", "Bạn không có quyền nhận cập nhật.");
        if (request.signal.aborted) return new Response(null, { status: 499 });

        let controller: ReadableStreamDefaultController<Uint8Array>;
        let connection: { close: () => void } | undefined;
        const timers: {
            heartbeat?: ReturnType<typeof setInterval>;
            lifetime?: ReturnType<typeof setTimeout>;
        } = {};
        let closed = false;

        function close() {
            if (closed) return;
            closed = true;
            clearInterval(timers.heartbeat);
            clearTimeout(timers.lifetime);
            request.signal.removeEventListener("abort", close);
            connection?.close();
            // cancel() may already have closed the readable side.
            try { controller.close(); } catch {}
        }
        function send(text: string) {
            if (closed) return;
            if ((controller.desiredSize ?? 0) < 0) return close();
            try { controller.enqueue(encoder.encode(text)); } catch { close(); }
        }
        const body = new ReadableStream<Uint8Array>({
            start(value) { controller = value; },
            cancel() { close(); },
        });
        request.signal.addEventListener("abort", close, { once: true });
        const onChange = () => send(`data: ${JSON.stringify(changeEvent)}\n\n`);
        try {
            if (!apiUrl && channel === "chat") {
                const { subscribeChat } = await import("../chat/mock");
                if (closed) throw new Error("Connection closed");
                connection = subscribeChat(identity.userId, onChange);
            } else if (apiUrl) {
                const socket = connectSocket({
                    apiUrl, channel, accessToken: identity.access, userId: identity.userId,
                    signal: request.signal, onChange, onClose: close,
                });
                connection = socket;
                await socket.ready;
            } else throw new Error("Missing gateway");
            if (closed) throw new Error("Connection closed");
        } catch {
            close();
            return apiError(503, "SERVICE_UNAVAILABLE", "Chưa kết nối được luồng cập nhật.");
        }

        // Reload REST state after every connect to recover changes missed while offline.
        onChange();
        timers.heartbeat = setInterval(() => send(": heartbeat\n\n"), 15_000);
        // Reopen through HTTP so session validation and cookie renewal run regularly.
        timers.lifetime = setTimeout(close, 60_000);
        return new Response(body, {
            headers: {
                "Content-Type": "text/event-stream; charset=utf-8",
                "Cache-Control": "private, no-store, no-transform",
                "X-Accel-Buffering": "no",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (error) {
        if (error instanceof AuthServiceError && error.status === 429) {
            const response = apiError(429, "RATE_LIMITED", "Vui lòng thử lại sau.");
            response.headers.set("Retry-After", String(error.retryAfter));
            return response;
        }
        return apiError(503, "SERVICE_UNAVAILABLE", "Chưa kết nối được luồng cập nhật.");
    }
}
