import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

// Test-only upstream, never imported by production code. The subscription suite
// exercises the actual BFF cookies/session/CSRF without consuming gateway limits.
export async function startSubscriptionAuthServer(options: { profileStatus?: () => 200 | 429 | 503; retryAfter?: number; role?: 'CANDIDATE' | 'RECRUITER' | 'ADMIN'; displayName?: string; avatarUrl?: string; userId?: string; isolateAccounts?: boolean; onProfileRead?: () => void;
    identities?: Record<string, { id: string; role: 'CANDIDATE' | 'RECRUITER'; name: string }>;
} = {}) {
    let email = 'checkout@example.test';
    let access = 'subscription-e2e-access';
    let userId = options.userId ?? '00000000-0000-4000-8000-000000097001';
    const user = () => ({ id: userId, email, displayName: options.displayName ?? 'Nhà tuyển dụng kiểm thử thanh toán', avatarUrl: options.avatarUrl, status: 'ACTIVE', roles: [options.role ?? 'RECRUITER'], createdAt: '2026-11-27T00:00:00Z' });
    const accounts = new Map<string, ReturnType<typeof user>>();
    const tokens = { accessToken: access, refreshToken: 'subscription-e2e-refresh', tokenType: 'Bearer', expiresInSeconds: 3600 };
    const server = createServer(async (request, response) => {
        response.setHeader('Content-Type', 'application/json');
        const send = (status: number, value: unknown) => { response.statusCode = status; response.end(JSON.stringify(value)); };
        if (['/api/v1/auth/register', '/api/v1/auth/login'].includes(request.url ?? '') && request.method === 'POST') {
            const chunks: Buffer[] = [];
            for await (const chunk of request) chunks.push(Buffer.from(chunk));
            const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            if (typeof body === 'object' && body && 'email' in body && typeof body.email === 'string') email = body.email;
            const identity = options.identities?.[email];
            if (identity) {
                const account = { ...user(), id: identity.id, roles: [identity.role], displayName: identity.name };
                const accessToken = randomUUID();
                accounts.set(accessToken, account);
                return send(200, { success: true, data: { user: account, tokens: { ...tokens, accessToken } } });
            }
            if (options.isolateAccounts) {
                userId = randomUUID();
                access = `subscription-e2e-${randomUUID()}`;
                tokens.accessToken = access;
                accounts.set(access, user());
            }
            return send(request.url === '/api/v1/auth/register' ? 201 : 200, { success: true, data: { user: user(), tokens } });
        }
        if (request.url === '/api/v1/auth/me') {
            options.onProfileRead?.();
            const status = options.profileStatus?.() ?? 200;
            if (status !== 200) {
                response.setHeader('Retry-After', String(options.retryAfter ?? 2));
                return send(status, { error: { code: status === 429 ? 'TOO_MANY_REQUESTS' : 'SERVICE_UNAVAILABLE' } });
            }
            const profile = options.isolateAccounts || options.identities ? accounts.get(request.headers.authorization?.replace(/^Bearer /, '') ?? '') : request.headers.authorization === `Bearer ${access}` ? user() : undefined;
            return profile ? send(200, { success: true, data: { profile } }) : send(401, { error: { code: 'UNAUTHENTICATED' } });
        }
        if (request.url === '/api/v1/auth/refresh') return send(200, { success: true, data: { tokens } });
        if (request.url === '/api/v1/auth/logout' && request.method === 'POST') return send(200, { success: true, message: 'Logged out' });
        send(404, { error: { code: 'NOT_FOUND' } });
    });
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(3388, '127.0.0.1', resolve); });
    return async () => { await new Promise<void>((resolve, reject) => { server.close(error => error ? reject(error) : resolve()); server.closeAllConnections(); }); };
}
