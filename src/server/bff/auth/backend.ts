import { getBackendTimeoutMs } from '@/lib/env';
import { z } from "zod";
import { createHash } from 'node:crypto';
import { authRetryAfter } from './service-error';
import { snapshotResponse, restoreResponse, type ResponseSnapshot } from '../response-snapshot';
import type { components } from "@/lib/api/generated/schema";

export const userSchema = z.object({
    id: z.uuid(),
    email: z.email(),
    displayName: z.string().min(1),
    avatarUrl: z.url().nullish(),
    status: z.enum(["ACTIVE", "DISABLED"]),
    roles: z.array(z.enum(["CANDIDATE", "RECRUITER", "ADMIN"])).min(1),
    createdAt: z.iso.datetime({ offset: true }).nullish(),
});
export const tokensSchema = z.object({
    accessToken: z.string().min(1),
    refreshToken: z.string().min(1),
    tokenType: z.literal("Bearer"),
    expiresInSeconds: z.number().int().positive().max(2147483647),
});
export const authSchema = z.object({
    success: z.literal(true),
    data: z.object({ user: userSchema, tokens: tokensSchema }),
});
export const profileSchema = z.object({
    success: z.literal(true),
    data: z.object({ profile: userSchema }),
});
export const refreshSchema = z.object({
    success: z.literal(true),
    data: z.object({ tokens: tokensSchema }),
});
export const messageSchema = z.object({
    success: z.literal(true),
    message: z.string(),
});

export function mapUser(
    value: z.infer<typeof userSchema>,
): components["schemas"]["User"] | null {
    const roles = [...new Set(value.roles)];
    if (roles.length === 0) return null;
    const roleMap = {
        CANDIDATE: "candidate",
        RECRUITER: "recruiter",
        ADMIN: "admin",
    } as const;
    return {
        id: value.id,
        email: value.email,
        fullName: value.displayName,
        role: roleMap[roles[0]],
        status: value.status === "ACTIVE" ? "active" : "locked",
        ...(value.createdAt ? { createdAt: value.createdAt } : {}),
        ...(value.avatarUrl ? { avatarUrl: value.avatarUrl } : {}),
    };
}

// Never retain a profile after verification. Only remember the gateway's
// retry deadline so background reads cannot keep hitting a throttled session.
const pendingProfiles = new Map<string, Promise<ResponseSnapshot>>();
const profileRetryAt = new Map<string, number>();

export async function callAuth(
    backend: string,
    path: string,
    body?: unknown,
    access?: string,
    options?: { batchProfileRead: boolean },
) {
    const send = () => fetch(`${backend.replace(/\/$/, "")}/auth/${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: {
            Accept: "application/json",
            ...(body === undefined
                ? {}
                : { "Content-Type": "application/json" }),
            ...(access ? { Authorization: `Bearer ${access}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
        redirect: "error",
        // Password reset waits for synchronous SMTP delivery in auth-service.
        signal: AbortSignal.timeout(getBackendTimeoutMs(path === "forgot-password" ? 30000 : 5000)),
    });
    if (path !== 'me' || body !== undefined || !access) return send();
    const key = createHash('sha256').update(`${backend}\0${access}`).digest('hex');
    const retryAt = profileRetryAt.get(key);
    if (retryAt !== undefined) {
        const remaining = retryAt - Date.now();
        if (remaining > 0) return new Response(null, {
            status: 429,
            headers: { 'Retry-After': String(Math.ceil(remaining / 1000)), 'Cache-Control': 'no-store' },
        });
        profileRetryAt.delete(key);
    }
    let pending = pendingProfiles.get(key);
    if (!pending) {
        pending = (async () => {
            // Let sibling GETs issued by the same render join before verification.
            // Later callers can only join while verification is still in flight.
            if (options?.batchProfileRead) await new Promise(resolve => setTimeout(resolve, 15));
            const response = await send();
            if (response.status === 429) {
                const seconds = authRetryAfter(response.headers.get('Retry-After'), 60);
                if (profileRetryAt.size >= 1000) profileRetryAt.delete(profileRetryAt.keys().next().value!);
                profileRetryAt.set(key, Date.now() + seconds * 1000);
            }
            return snapshotResponse(response);
        })().finally(() => pendingProfiles.delete(key));
        pendingProfiles.set(key, pending);
    }
    return restoreResponse(await pending);
}
