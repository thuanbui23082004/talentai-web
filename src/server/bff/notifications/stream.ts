import type { components } from "@/lib/api/generated/schema";
import { isTrustedOrigin, readAuthCookies } from "../auth/cookies";
import { readRequestIdentity } from "../auth/session";
import { apiError } from "../responses";
import { connectNotificationSocket } from "./stomp-connection";

const changeEvent: components["schemas"]["NotificationChangeEvent"] = { type: "notifications.changed" };
const encoder = new TextEncoder();

/** The browser sees only a cache invalidation signal. Its HttpOnly token stays inside the BFF. */
export async function handleNotificationStream(request: Request, apiUrl: string): Promise<Response> {
    if (request.method !== "GET") return apiError(405, "BAD_REQUEST", "Phương thức không được hỗ trợ.");
    if (!isTrustedOrigin(request)) return apiError(403, "FORBIDDEN", "Nguồn kết nối không hợp lệ.");
    if (new URL(request.url).search) return apiError(422, "VALIDATION_FAILED", "Kết nối thông báo không nhận tham số.");

    try {
        const identity = await readRequestIdentity(request);
        if (!identity) {
            const cookies = readAuthCookies(request.headers.get("cookie"));
            return apiError(401, cookies.access || cookies.refresh ? "SESSION_EXPIRED" : "UNAUTHENTICATED", "Vui lòng đăng nhập.");
        }
        if (!["candidate", "recruiter", "admin"].includes(identity.user.role))
            return apiError(403, "FORBIDDEN", "Bạn không có quyền nhận thông báo.");
        if (request.signal.aborted) return new Response(null, { status: 499 });

        let controller: ReadableStreamDefaultController<Uint8Array>;
        let connection: ReturnType<typeof connectNotificationSocket> | undefined;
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
        try {
            connection = connectNotificationSocket({
                apiUrl, accessToken: identity.access, userId: identity.userId,
                signal: request.signal,
                onChange: () => send(`data: ${JSON.stringify(changeEvent)}\n\n`),
                onClose: close,
            });
            await connection.ready;
            if (closed) throw new Error("Connection closed");
        } catch {
            close();
            return apiError(503, "SERVICE_UNAVAILABLE", "Chưa kết nối được thông báo realtime.");
        }

        // Reload REST state after every connect to recover notifications missed while offline.
        send(`data: ${JSON.stringify(changeEvent)}\n\n`);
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
    } catch {
        return apiError(503, "SERVICE_UNAVAILABLE", "Chưa kết nối được thông báo realtime.");
    }
}
