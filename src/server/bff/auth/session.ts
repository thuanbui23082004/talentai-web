import { getAuthApiUrl } from "@/lib/env";
import { cache } from "react";
import { callAuth, mapUser, profileSchema } from "./backend";
import { csrfTokenFor, readAuthCookies } from "./cookies";
import { AuthServiceError, authRetryAfter } from './service-error';

// Java is the authority. Never decode a browser-supplied JWT to trust its role.
// Server Components can read cookies but must not rotate/write them.
// React memoizes only within one Server Component render. Route handlers and
// proxy requests still verify with Java; no identity survives into a new request.
const readVerifiedProfile = cache(async (backend: string, access: string) => {
    const upstream = await callAuth(backend, "me", undefined, access);
    if ([401, 403].includes(upstream.status)) return null;
    if (!upstream.ok) throw new AuthServiceError(upstream.status === 429 ? 429 : 503, authRetryAfter(upstream.headers.get('Retry-After'), upstream.status === 429 ? 60 : 5));
    const result = profileSchema.parse(await upstream.json());
    const user = mapUser(result.data.profile);
    return user?.status === "active" ? user : null;
});

export async function readServerSession(cookieHeader: string | null) {
    const { access } = readAuthCookies(cookieHeader);
    return access ? readVerifiedProfile(getAuthApiUrl(), access) : null;
}

// Request context for business adapters. No identity cache spans requests.
export async function readRequestIdentity(request: Request) {
    const cookieHeader = request.headers.get("cookie");
    const user = await readServerSession(cookieHeader);
    if (!user) return null;
    const cookies = readAuthCookies(cookieHeader);
    return {
        user,
        userId: user.id,
        access: cookies.access!,
        csrf: csrfTokenFor(cookies),
    };
}
