const CALENDAR_PATH = '/recruiter/interviews';
const RETURN_KEYS = ['date', 'view', 'filter', 'jobId', 'from', 'to', 'q'];

/** Keep calendar state in a reloadable URL without accepting external return links. */
export function calendarReturnPath(value?: string | null) {
    if (!value || !value.startsWith(CALENDAR_PATH + '?')) return CALENDAR_PATH;
    try {
        const url = new URL(value, 'https://talentai.invalid');
        if (url.origin !== 'https://talentai.invalid' || url.pathname !== CALENDAR_PATH) return CALENDAR_PATH;
        const params = new URLSearchParams();
        for (const key of RETURN_KEYS) { const entry = url.searchParams.get(key); if (entry) params.set(key, entry); }
        return CALENDAR_PATH + (params.size ? `?${params}` : '');
    } catch { return CALENDAR_PATH; }
}

export function interviewDetailHref(id: string, returnTo?: string) {
    const back = calendarReturnPath(returnTo);
    return `${CALENDAR_PATH}/${encodeURIComponent(id)}${back === CALENDAR_PATH ? '' : `?${new URLSearchParams({ returnTo: back })}`}`;
}
