export function authRetryAfter(value: string | null, fallback: number, now = Date.now()) {
    const seconds = value && /^\d+$/.test(value)
        ? Number(value)
        : value ? Math.ceil((Date.parse(value) - now) / 1000) : fallback;
    return Number.isFinite(seconds) ? Math.max(1, Math.min(3600, seconds)) : fallback;
}

export class AuthServiceError extends Error {
    constructor(public readonly status: 429 | 503, public readonly retryAfter: number) {
        super('Auth service temporarily unavailable');
        this.name = 'AuthServiceError';
    }
}
