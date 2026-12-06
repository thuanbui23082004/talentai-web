import { createServer } from 'node:http';

// Test-only upstream, never imported by production code. The subscription suite
// exercises the actual BFF cookies/session/CSRF without consuming gateway limits.
export async function startSubscriptionAuthServer(options: { profileStatus?: () => 200 | 429 | 503; retryAfter?: number; role?: 'CANDIDATE' | 'RECRUITER'; displayName?: string; avatarUrl?: string; userId?: string; onProfileRead?: () => void } = {}) {
    let email = 'checkout@example.test';
    const access = 'subscription-e2e-access';
    const user = () => ({ id: options.userId ?? '00000000-0000-4000-8000-000000097001', email, displayName: options.displayName ?? 'Nhà tuyển dụng kiểm thử thanh toán', avatarUrl: options.avatarUrl, status: 'ACTIVE', roles: [options.role ?? 'RECRUITER'], createdAt: '2026-11-27T00:00:00Z' });
    const tokens = { accessToken: access, refreshToken: 'subscription-e2e-refresh', tokenType: 'Bearer', expiresInSeconds: 3600 };
    const server = createServer(async (request, response) => {
        response.setHeader('Content-Type', 'application/json');
        const send = (status: number, value: unknown) => { response.statusCode = status; response.end(JSON.stringify(value)); };
        if (request.url === '/api/v1/auth/register' && request.method === 'POST') {
            const chunks: Buffer[] = [];
            for await (const chunk of request) chunks.push(Buffer.from(chunk));
            const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            if (typeof body === 'object' && body && 'email' in body && typeof body.email === 'string') email = body.email;
            return send(201, { success: true, data: { user: user(), tokens } });
        }
        if (request.url === '/api/v1/auth/me') {
            options.onProfileRead?.();
            const status = options.profileStatus?.() ?? 200;
            if (status !== 200) {
                response.setHeader('Retry-After', String(options.retryAfter ?? 2));
                return send(status, { error: { code: status === 429 ? 'TOO_MANY_REQUESTS' : 'SERVICE_UNAVAILABLE' } });
            }
            return request.headers.authorization === `Bearer ${access}` ? send(200, { success: true, data: { profile: user() } }) : send(401, { error: { code: 'UNAUTHENTICATED' } });
        }
        if (request.url === '/api/v1/auth/refresh') return send(200, { success: true, data: { tokens } });
        if (request.url === '/api/v1/auth/logout' && request.method === 'POST') return send(200, { success: true, message: 'Logged out' });
        send(404, { error: { code: 'NOT_FOUND' } });
    });
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(3388, '127.0.0.1', resolve); });
    return async () => { await new Promise<void>((resolve, reject) => { server.close(error => error ? reject(error) : resolve()); server.closeAllConnections(); }); };
}
