export type InsightArtKind = "match" | "skills" | "gaps" | "strength" | "growth" | "explain";

/** Small marketing illustrations, rendered as vectors rather than six raster downloads. */
export function HomeAiInsightArt({ kind }: { kind: InsightArtKind }) {
    const id = `home-ai-art-${kind}`;
    const purple = `url(#${id}-purple)`;
    const paper = `url(#${id}-paper)`;
    const gold = `url(#${id}-gold)`;
    const lavender = `url(#${id}-lavender)`;
    const artwork = {
        match: (
            <g>
                <circle cx="49" cy="50" r="32" fill="var(--secondary-hover)" />
                <circle cx="49" cy="45" r="32" fill={purple} />
                <circle cx="49" cy="45" r="25" fill={paper} />
                <path d="M29 51a22 22 0 0 1 36-23" stroke="var(--secondary-hover)" strokeWidth="5" strokeLinecap="round" />
                <path d="M29 51a22 22 0 0 1 17-28" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" />
                <path d="m49 46 15-17-9 22z" fill={gold} />
                <circle cx="49" cy="46" r="5" fill="var(--brand-deep)" />
                <rect x="36" y="60" width="25" height="4" rx="2" fill="var(--secondary-hover)" />
                <path d="m79 14 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="var(--illustration-gold)" />
            </g>
        ),
        skills: (
            <g>
                <rect x="29" y="13" width="46" height="63" rx="8" transform="rotate(10 52 45)" fill={purple} />
                <rect x="18" y="19" width="46" height="63" rx="8" fill={paper} stroke="var(--secondary-hover)" />
                <circle cx="32" cy="35" r="6" fill={lavender} />
                <path d="M24 49a8 8 0 0 1 16 0" fill="var(--primary)" />
                <path d="M45 33h10M45 39h8M26 59h28M26 66h20M26 73h15" stroke="var(--secondary-hover)" strokeWidth="3" strokeLinecap="round" />
                <path d="m72 49 15 6v13c0 9-8 16-15 19-7-3-15-10-15-19V55z" fill="var(--success)" />
                <path d="m65 67 5 5 10-12" stroke="var(--card)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="m12 22 2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="var(--illustration-gold)" />
            </g>
        ),
        gaps: (
            <g>
                <path d="M17 46h17v-5a7 7 0 1 1 14 0v5h17v17h-5a7 7 0 1 0 0 14h5v10H17z" fill="var(--secondary-hover)" />
                <path d="M17 40h17v-5a7 7 0 1 1 14 0v5h17v17h-5a7 7 0 1 0 0 14h5v10H17z" fill={purple} />
                <path d="M61 18h18v17h-5a7 7 0 1 0 0 14h5v17H62V55a7 7 0 1 1-14 0V44H37V28h17a7 7 0 0 1 7-10" fill={gold} transform="rotate(8 61 43)" />
                <path d="M22 46h7M22 50v20" stroke="var(--secondary)" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
                <circle cx="84" cy="17" r="10" fill={paper} stroke="var(--secondary-hover)" />
                <path d="M84 12v10m-5-5h10" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" />
            </g>
        ),
        strength: (
            <g>
                <path d="m34 57-6 31 18-9 6 8 9-30z" fill={purple} />
                <path d="m58 58 14 29-16-5-8 6-5-31z" fill="var(--primary)" />
                <circle cx="50" cy="44" r="30" fill="var(--illustration-gold-deep)" />
                <circle cx="50" cy="40" r="30" fill={gold} />
                <circle cx="50" cy="40" r="24" stroke="var(--illustration-gold-light)" strokeWidth="1.5" />
                <path d="m50 19 6 13 15 2-11 10 3 15-13-7-13 7 3-15-11-10 15-2z" fill="var(--card)" />
                <path d="m50 19 6 13-6 9-6-9zM50 41l13 18-13-7z" fill="var(--illustration-gold-light)" />
                <path d="m85 14 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM13 41l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="var(--primary)" />
            </g>
        ),
        growth: (
            <g>
                <path d="m19 64 17-8 7 5v23l-17 5-7-5z" fill="var(--secondary-hover)" />
                <rect x="19" y="61" width="17" height="24" rx="4" fill={lavender} />
                <path d="m43 47 17-8 7 5v40l-17 5-7-5z" fill="var(--primary)" />
                <rect x="43" y="44" width="17" height="41" rx="4" fill={purple} />
                <path d="m67 29 17-8 7 5v58l-17 5-7-5z" fill="var(--illustration-gold-deep)" />
                <rect x="67" y="26" width="17" height="59" rx="4" fill={gold} />
                <path d="M17 48 39 28l15 5 20-19" stroke="var(--brand-deep)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="m64 13 12-1-1 12" stroke="var(--brand-deep)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M24 66v12M48 50v26M72 33v43" stroke="var(--card)" strokeWidth="2" opacity="0.4" strokeLinecap="round" />
            </g>
        ),
        explain: (
            <g>
                <path d="M40 14h35a12 12 0 0 1 12 12v22a12 12 0 0 1-12 12h-4l-9 10v-10H40a12 12 0 0 1-12-12V26a12 12 0 0 1 12-12" fill={lavender} />
                <path d="M25 28h38a14 14 0 0 1 14 14v22a14 14 0 0 1-14 14H41L26 89V78h-1a14 14 0 0 1-14-14V42a14 14 0 0 1 14-14" fill="var(--brand-deep)" />
                <path d="M25 24h38a14 14 0 0 1 14 14v22a14 14 0 0 1-14 14H41L26 85V74h-1a14 14 0 0 1-14-14V38a14 14 0 0 1 14-14" fill={purple} />
                <path d="m33 40 12-5 12 8-2 14-14 6-12-10zM33 40l8 12 16-9M41 52v11M45 35l-4 17-12 1" stroke="var(--card)" strokeWidth="1.6" opacity="0.8" />
                {[ [33,40], [45,35], [57,43], [55,57], [41,63], [29,53], [41,52] ].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" fill="var(--card)" />)}
                <path d="m83 8 3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill={gold} />
            </g>
        ),
    }[kind];

    return (
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id={`${id}-purple`} x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="var(--brand-bright)" />
                    <stop offset="1" stopColor="var(--brand-deep)" />
                </linearGradient>
                <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="var(--card)" />
                    <stop offset="1" stopColor="var(--secondary)" />
                </linearGradient>
                <linearGradient id={`${id}-lavender`} x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="var(--secondary)" />
                    <stop offset="1" stopColor="var(--secondary-hover)" />
                </linearGradient>
                <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="var(--illustration-gold-light)" />
                    <stop offset="0.55" stopColor="var(--illustration-gold)" />
                    <stop offset="1" stopColor="var(--illustration-gold-deep)" />
                </linearGradient>
            </defs>
            <ellipse cx="51" cy="89" rx="31" ry="5" fill="var(--primary)" opacity="0.09" />
            {artwork}
        </svg>
    );
}
