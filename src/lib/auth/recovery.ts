export function sessionReturnPath(value?: string) {
    if (!value?.startsWith('/') || value.includes('\\')) return '/';
    try {
        const target = new URL(value, 'https://talentai.invalid');
        return target.origin === 'https://talentai.invalid' && /^\/(candidate|recruiter|admin)(\/|$)/.test(target.pathname)
            ? target.pathname + target.search : '/';
    } catch { return '/'; }
}

export function sessionRecoveryPath(returnTo: string | undefined, status: 429 | 503, retryAfter: number) {
    const params = new URLSearchParams({ next: sessionReturnPath(returnTo), reason: status === 429 ? 'rate-limited' : 'unavailable', retryAfter: String(retryAfter) });
    return `/session-unavailable?${params}`;
}
