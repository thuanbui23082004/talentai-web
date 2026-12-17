import { z } from "zod";
import { ApiError } from "./errors";
import { retryAfterSeconds } from './retry-after';

export const SESSION_EXPIRED_EVENT = "talentai:session-expired";
const publicAuthPaths = new Set([
    "/auth/login",
    "/auth/register",
    "/auth/social-login",
    "/auth/forgot-password",
    "/auth/verify-otp",
    "/auth/reset-password",
    "/auth/refresh",
    "/auth/logout",
]);

export function createSessionFetch({
    baseUrl = "/api/bff",
    fetch: network = (input, init) => globalThis.fetch(input, init),
    onExpired = () => {
        if (typeof window !== "undefined")
            window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    },
}: {
    baseUrl?: string;
    fetch?: typeof globalThis.fetch;
    onExpired?: () => void;
} = {}) {
    let pendingRefresh: Promise<boolean> | undefined;
    let generation = 0;
    let profileCooldown: { until: number; response: Response } | undefined;

    function authRequest(path: string, method = "GET") {
        return network(`${baseUrl}${path}`, {
            method,
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" },
        });
    }

    function profileCooldownResponse() {
        if (!profileCooldown || profileCooldown.until <= Date.now()) return;
        const cached = profileCooldown.response.clone();
        const headers = new Headers(cached.headers);
        headers.set('Retry-After', String(Math.ceil((profileCooldown.until - Date.now()) / 1000)));
        return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
    }

    function refresh() {
        pendingRefresh ??= (async () => {
            let response: Response;
            try {
                response = await authRequest("/auth/refresh", "POST");
            } catch {
                throw new ApiError(
                    "Không thể làm mới phiên. Vui lòng thử lại.",
                    503,
                    "SERVICE_UNAVAILABLE",
                );
            }
            if (response.status === 401) {
                onExpired();
                return false;
            }
            if (!response.ok)
                throw new ApiError(
                    "Không thể làm mới phiên. Vui lòng thử lại.",
                    response.status,
                    response.status === 429
                        ? "RATE_LIMITED"
                        : "SERVICE_UNAVAILABLE",
                );
            const body = z
                .object({
                    csrfToken: z.string().min(1),
                    expiresInSeconds: z.number().positive(),
                })
                .safeParse(await response.json().catch(() => null));
            if (!body.success)
                throw new ApiError(
                    "Phản hồi làm mới phiên không hợp lệ.",
                    503,
                    "SERVICE_UNAVAILABLE",
                );
            generation++;
            profileCooldown = undefined;
            return true;
        })().finally(() => {
            pendingRefresh = undefined;
        });
        return pendingRefresh;
    }

    async function read(request: Request, path: string) {
        const cooldown = path === '/me' ? profileCooldownResponse() : undefined;
        if (cooldown) return cooldown;
        const startedAt = generation;
        const retry = request.clone();
        const response = await network(request);
        if (path === '/me') {
            profileCooldown = response.status === 429
                ? { until: Date.now() + retryAfterSeconds(response.headers.get('Retry-After'), 60) * 1000, response: response.clone() }
                : undefined;
        }
        if (response.status !== 401) return response;
        if (path === "/me" || path === '/auth/csrf') {
            const error = await response
                .clone()
                .json()
                .catch(() => null);
            // These endpoints distinguish anonymous visitors from expired access cookies.
            if (error?.error?.code === "UNAUTHENTICATED") return response;
        }
        // A slower concurrent request may return 401 after another request already refreshed.
        if (startedAt === generation && !(await refresh())) return response;
        return network(retry); // Retry a read once; never recurse on a second 401.
    }

    const authenticatedFetch = async (input: RequestInfo | URL, init?: RequestInit, batchToken?: string) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        const base = new URL(
            baseUrl,
            typeof location === "undefined" ? request.url : location.origin,
        );
        if (
            url.origin !== base.origin ||
            !url.pathname.startsWith(`${base.pathname}/`)
        )
            return network(request);
        const path = url.pathname.slice(base.pathname.length);
        if (publicAuthPaths.has(path)) {
            const response = await network(request);
            if (response.ok && ['/auth/login', '/auth/register', '/auth/logout', '/auth/refresh'].includes(path)) profileCooldown = undefined;
            return response;
        }
        if (request.method === "GET" || request.method === "HEAD")
            return read(request, path);

        const cooldown = profileCooldownResponse();
        if (cooldown) return cooldown;
        if (pendingRefresh) await pendingRefresh;
        // Prepare CSRF/refresh only. The BFF authenticates and authorizes the
        // actual write; a separate GET /me here repeated that same verification.
        let token = batchToken;
        if (!token) {
            const csrf = await read(
                new Request(`${base.href}/auth/csrf`, {
                    credentials: "same-origin",
                    cache: "no-store",
                    signal: request.signal,
                }),
                '/auth/csrf',
            );
            if (!csrf.ok) return csrf;
            token = z.object({ csrfToken: z.string().min(1) }).parse(await csrf.json()).csrfToken;
        }
        request.headers.set("X-CSRF-Token", token);
        const response = await network(request); // Writes are sent exactly once.
        // Restore cookies for the next action if access was revoked/expired early.
        // Never replay a write automatically, even after a successful refresh.
        if (response.status === 401) await refresh();
        return response;
    };

    // Scope the token to the caller's batch. Each write still passes the BFF session and CSRF checks.
    const withCsrf = (token: string) => (request: Request) => authenticatedFetch(request, undefined, token);
    return { fetch: authenticatedFetch, refresh, withCsrf };
}

export const sessionFetch = createSessionFetch();
