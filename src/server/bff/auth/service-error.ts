export { retryAfterSeconds as authRetryAfter } from '@/lib/api/retry-after';

export class AuthServiceError extends Error {
    constructor(public readonly status: 429 | 503, public readonly retryAfter: number) {
        super('Auth service temporarily unavailable');
        this.name = 'AuthServiceError';
    }
}
