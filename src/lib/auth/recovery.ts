export function sessionReturnPath(value?: string) {
    if (!value?.startsWith('/') || value.includes('\\')) return '/';
    try {
        const target = new URL(value, 'https://talentai.invalid');
        return target.origin === 'https://talentai.invalid' && /^\/(candidate|recruiter|admin)(\/|$)/.test(target.pathname)
            ? target.pathname + target.search : '/';
    } catch { return '/'; }
}
