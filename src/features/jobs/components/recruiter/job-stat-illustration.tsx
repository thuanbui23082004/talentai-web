import { useId } from 'react';

export type JobStatKind = 'total' | 'active' | 'paused' | 'closed';

/** Decorative illustrations; the adjacent statistic supplies the accessible label. */
export function JobStatIllustration({ kind }: { kind: JobStatKind }) {
    const id = useId();
    const paint = (name: string) => `url(#${id}-${name})`;
    return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id={`${id}-purple`} x1="14" y1="17" x2="49" y2="52" gradientUnits="userSpaceOnUse">
                    <stop stopColor="var(--brand-bright)" />
                    <stop offset="1" stopColor="var(--brand-deep)" />
                </linearGradient>
                <linearGradient id={`${id}-light`} x1="19" y1="18" x2="45" y2="49" gradientUnits="userSpaceOnUse">
                    <stop stopColor="var(--card)" />
                    <stop offset="1" stopColor="var(--secondary-hover)" />
                </linearGradient>
                <linearGradient id={`${id}-gold`} x1="25" y1="19" x2="46" y2="53" gradientUnits="userSpaceOnUse">
                    <stop stopColor="var(--illustration-gold-light)" />
                    <stop offset="0.5" stopColor="var(--illustration-gold)" />
                    <stop offset="1" stopColor="var(--illustration-gold-deep)" />
                </linearGradient>
                <radialGradient id={`${id}-glow`}>
                    <stop stopColor="var(--secondary-hover)" stopOpacity="0.8" />
                    <stop offset="1" stopColor="var(--secondary)" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="32" cy="33" r="30" fill={paint('glow')} />
            <ellipse cx="33" cy="56" rx="20" ry="3" fill="var(--brand-deep)" opacity="0.12" />
            <path d="M10 12v7M6.5 15.5h7" stroke="var(--illustration-gold)" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="55" cy="15" r="1.5" fill="var(--brand-bright)" opacity="0.45" />

            {kind === 'total' && <g transform="rotate(-10 32 34)">
                <path d="M24 24v-6a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4v6" stroke="var(--brand-bright)" strokeWidth="4" />
                <rect x="13" y="26" width="43" height="28" rx="7" fill="var(--brand-deep)" opacity="0.25" />
                <rect x="10" y="23" width="43" height="29" rx="7" fill={paint('purple')} />
                <path d="M11 31c12 8 28 8 41 0v-2a6 6 0 0 0-6-6H17a6 6 0 0 0-6 6z" fill="var(--brand-bright)" />
                <path d="M15 26h31" stroke="var(--card)" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M12 34c12 7 27 7 39 0" stroke="var(--brand-deep)" strokeOpacity="0.5" strokeWidth="1.5" />
                <rect x="28" y="33" width="8" height="10" rx="2.5" fill={paint('gold')} />
                <path d="M30.5 37h3" stroke="var(--rank-gold)" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M15 43v3a2 2 0 0 0 2 2h6" stroke="var(--card)" strokeOpacity="0.22" strokeWidth="1.5" strokeLinecap="round" />
            </g>}

            {kind === 'active' && <g transform="rotate(-12 32 33)">
                <path d="m23 35 4 17a3 3 0 0 0 3 2h4l-4-17" fill="var(--brand-deep)" />
                <path d="m23 35 4 14a2 2 0 0 0 2 2h3l-4-15" fill={paint('purple')} />
                <path d="M22 27 45 16v29L22 37z" fill={paint('purple')} />
                <path d="m23 28 18-8v9l-18 3z" fill="var(--brand-bright)" />
                <rect x="12" y="26" width="14" height="13" rx="4" fill={paint('purple')} />
                <path d="M15 29h8" stroke="var(--card)" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
                <rect x="42" y="14" width="7" height="33" rx="3.5" fill={paint('gold')} />
                <path d="M44 18v22" stroke="var(--illustration-gold-light)" strokeWidth="1.5" strokeLinecap="round" />
                <path d="m53 25 4-2m-4 9h5m-5 7 4 2" stroke="var(--illustration-gold)" strokeWidth="2.5" strokeLinecap="round" />
            </g>}

            {kind === 'paused' && <>
                <g transform="rotate(-8 30 32)">
                    <path d="M20 20h23c0 8-5 10-9 14 4 4 9 6 9 14H20c0-8 5-10 9-14-4-4-9-6-9-14Z" fill={paint('light')} stroke="var(--brand-bright)" strokeWidth="2.5" />
                    <path d="M24 24h15c-1 5-5 6-7.5 9C29 30 25 29 24 24Zm7.5 13c-2 3-6 5-7.5 8h15c-1.5-3-5.5-5-7.5-8Z" fill={paint('gold')} />
                    <rect x="16" y="14" width="31" height="7" rx="3.5" fill={paint('purple')} />
                    <rect x="16" y="47" width="31" height="7" rx="3.5" fill={paint('purple')} />
                    <path d="M20 16h20" stroke="var(--card)" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
                </g>
                <circle cx="47" cy="46" r="11" fill="var(--brand-deep)" opacity="0.15" transform="translate(1 2)" />
                <circle cx="47" cy="46" r="11" fill={paint('gold')} stroke="var(--card)" strokeWidth="2" />
                <path d="M44 42v8m6-8v8" stroke="var(--brand-deep)" strokeWidth="3" strokeLinecap="round" />
            </>}

            {kind === 'closed' && <>
                <g transform="rotate(-9 31 32)">
                    <rect x="18" y="16" width="33" height="38" rx="6" fill="var(--brand-deep)" opacity="0.2" />
                    <rect x="15" y="13" width="33" height="38" rx="6" fill={paint('purple')} />
                    <rect x="19" y="18" width="25" height="29" rx="3" fill={paint('light')} />
                    <rect x="24" y="10" width="15" height="9" rx="3" fill={paint('gold')} />
                    <path d="M27 13h9" stroke="var(--illustration-gold-light)" strokeWidth="1.5" strokeLinecap="round" />
                    <path d="M24 27h14m-14 6h10m-10 6h7" stroke="var(--brand-bright)" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
                </g>
                <circle cx="47" cy="46" r="12" fill="var(--brand-deep)" opacity="0.15" transform="translate(1 2)" />
                <circle cx="47" cy="46" r="12" fill={paint('gold')} stroke="var(--card)" strokeWidth="2" />
                <path d="m41.5 46 3.5 3.5 7-7" stroke="var(--brand-deep)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </>}
        </svg>
    );
}
