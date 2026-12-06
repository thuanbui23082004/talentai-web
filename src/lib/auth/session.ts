import type { components } from "@/lib/api/generated/schema";
import { cookies, headers } from "next/headers";
import { redirect } from 'next/navigation';
import { cache } from "react";
import { readServerSession } from "@/server/bff/auth/session";
import { AuthServiceError } from '@/server/bff/auth/service-error';
import { sessionRecoveryPath } from './recovery';

export type Session = {
    userId: string;
    role: components["schemas"]["Role"];
    user: components["schemas"]["User"];
};

export const getSession = cache(async (): Promise<Session | null> => {
    const cookieStore = await cookies();
    const header = ["access_token", "refresh_token"]
        .map((name) => `${name}=${cookieStore.get(name)?.value ?? ""}`)
        .join("; ");
    const user = await readServerSession(header).catch(async (error: unknown) => {
        if (!(error instanceof AuthServiceError)) throw error;
        const returnTo = (await headers()).get('x-talentai-return-path') ?? undefined;
        redirect(sessionRecoveryPath(returnTo, error.status, error.retryAfter));
    });
    return user ? { userId: user.id, role: user.role, user } : null;
});
