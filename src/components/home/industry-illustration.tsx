import { useId } from 'react';
import type { HomeContent } from '@/lib/home-content';

/** Shared with the mobile category artwork; SVG stays crisp at every card size. */
export function IndustryIllustration({ category }: { category: HomeContent["categories"][number]["icon"] }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const body = `category-body-${id}`;
  const paper = `category-paper-${id}`;
  const backdrop = `category-backdrop-${id}`;
  const kind = category;
  return <svg width={64} height={64} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="size-14 shrink-0 sm:size-16">
    <defs>
      <linearGradient id={body} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--brand-bright)" /><stop offset="1" stopColor="var(--brand-deep)" /></linearGradient>
      <linearGradient id={paper} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--card)" /><stop offset="1" stopColor="var(--industry-art-pale)" /></linearGradient>
      <linearGradient id={backdrop} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--industry-art-backdrop)" /><stop offset="1" stopColor="var(--industry-art-pale)" stopOpacity="0.85" /></linearGradient>
    </defs>
    <circle cx="32" cy="33" r="26" fill={`url(#${backdrop})`} />
    <ellipse cx="33" cy="54" rx="17" ry="3" fill="var(--primary)" opacity="0.1" />
    {kind === 'design' && <g>
      <rect x="20" y="11" width="17" height="40" rx="5" fill="var(--industry-art-outline)" transform="rotate(-29 28 46)" />
      <rect x="20" y="11" width="17" height="40" rx="5" fill="var(--industry-art-lavender)" transform="rotate(-14 28 46)" />
      <rect x="20" y="11" width="17" height="40" rx="5" fill={`url(#${body})`} stroke="var(--brand-deep)" strokeWidth="0.6" />
      <rect x="24" y="17" width="9" height="7" rx="2" fill="var(--card)" opacity="0.9" /><rect x="24" y="28" width="9" height="7" rx="2" fill="var(--industry-art-lavender)" /><circle cx="28.5" cy="44" r="2" fill="var(--card)" />
      <g transform="rotate(32 44 34)"><rect x="41" y="17" width="7" height="28" rx="2" fill="var(--industry-art-gold)" stroke="var(--industry-art-gold-ink)" strokeWidth="0.6" /><path d="m41 45 3.5 7 3.5-7" fill="var(--industry-art-gold-soft)" stroke="var(--industry-art-gold-ink)" strokeWidth="0.6" /><path d="m43 49 1.5 3 1.5-3" fill="var(--brand-deep)" /><path d="M43 22v18" stroke="var(--card)" strokeWidth="1.5" strokeLinecap="round" /></g>
    </g>}
    {kind === 'sales' && <g>
      <rect x="11" y="16" width="40" height="34" rx="6" fill={`url(#${paper})`} stroke="var(--industry-art-outline)" />
      <rect x="17" y="33" width="6" height="11" rx="2" fill="var(--industry-art-outline)" /><rect x="27" y="27" width="6" height="17" rx="2" fill="var(--brand-bright)" /><rect x="37" y="21" width="6" height="23" rx="2" fill={`url(#${body})`} />
      <path d="m15 29 12-10 8 3L49 9m-9 0h9v9" fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="48" cy="46" r="9" fill="var(--industry-art-gold)" stroke="var(--industry-art-gold-ink)" strokeWidth="0.6" /><path d="M48 40v12m3-9h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4h-4" fill="none" stroke="var(--brand-deep)" strokeWidth="1.5" strokeLinecap="round" />
    </g>}
    {kind === 'marketing' && <g transform="rotate(-12 32 32)">
      <path d="m22 34 6 18h9l-6-19" fill="var(--brand-deep)" /><path d="m12 24 34-12v32L12 33Z" fill={`url(#${body})`} stroke="var(--brand-deep)" strokeWidth="0.7" />
      <rect x="8" y="23" width="12" height="13" rx="4" fill="var(--industry-art-lavender)" /><path d="M42 12h5v33h-5Z" fill="var(--industry-art-gold)" />
      <path d="M25 23v9" stroke="var(--card)" strokeWidth="2" strokeLinecap="round" opacity="0.65" /><path d="m52 15 5-4m-4 15h7m-8 10 5 4" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" />
    </g>}
    {kind === 'finance' && <g>
      <rect x="10" y="21" width="39" height="29" rx="6" fill={`url(#${body})`} stroke="var(--brand-deep)" strokeWidth="0.6" /><path d="M15 20v-5a3 3 0 0 1 3-3h22v9" fill={`url(#${paper})`} stroke="var(--industry-art-outline)" /><path d="M20 16h14" stroke="var(--industry-art-lavender)" strokeWidth="2" strokeLinecap="round" />
      <rect x="34" y="29" width="18" height="13" rx="4" fill="var(--industry-art-lavender)" stroke="var(--industry-art-outline)" /><circle cx="40" cy="35.5" r="2" fill="var(--brand-deep)" />
      <circle cx="20" cy="43" r="10" fill="var(--industry-art-gold-ink)" /><circle cx="20" cy="41" r="10" fill="var(--industry-art-gold)" /><circle cx="20" cy="41" r="7" fill="none" stroke="var(--industry-art-gold-ink)" strokeWidth="0.8" /><path d="M20 36v10m3-8h-4a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3h-4" fill="none" stroke="var(--brand-deep)" strokeWidth="1.5" strokeLinecap="round" />
    </g>}
    {kind === 'technology' && <g>
      <path d="M29 45v8m-8 1h22" stroke="var(--brand-deep)" strokeWidth="3" strokeLinecap="round" />
      <rect x="9" y="13" width="46" height="34" rx="6" fill={`url(#${body})`} stroke="var(--brand-deep)" /><rect x="13" y="17" width="38" height="23" rx="3" fill={`url(#${paper})`} />
      <path d="m23 23-5 5 5 5m18-10 5 5-5 5m-6-12-5 14" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="32" cy="43.5" r="1.5" fill="var(--card)" />
      <rect x="43" y="5" width="12" height="12" rx="3" fill="var(--industry-art-gold)" /><rect x="46" y="8" width="6" height="6" rx="1" fill="none" stroke="var(--brand-deep)" /><path d="M46 3v2m6-2v2m5 3h-2m2 6h-2" stroke="var(--industry-art-gold-ink)" strokeWidth="1.5" strokeLinecap="round" />
    </g>}
    {kind === 'people' && <g>
      <rect x="12" y="11" width="40" height="42" rx="6" fill={`url(#${paper})`} stroke="var(--industry-art-outline)" /><path d="M18 11h28a6 6 0 0 1 6 6v4H12v-4a6 6 0 0 1 6-6Z" fill={`url(#${body})`} /><rect x="26" y="7" width="12" height="9" rx="3" fill="var(--industry-art-lavender)" stroke="var(--primary)" />
      <circle cx="22" cy="30" r="5" fill="var(--industry-art-outline)" /><circle cx="43" cy="30" r="5" fill="var(--industry-art-gold)" /><path d="M14 46v-4a8 8 0 0 1 16 0v4m5 0v-4a8 8 0 0 1 16 0v4" fill="var(--industry-art-lavender)" />
      <circle cx="32" cy="32" r="6" fill={`url(#${body})`} /><path d="M22 48v-3a10 10 0 0 1 20 0v3Z" fill={`url(#${body})`} /><path d="m29 42 3 3 4-5" fill="none" stroke="var(--card)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </g>}
    {kind === 'engineering' && <g>
      <rect x="11" y="12" width="34" height="40" rx="5" fill={`url(#${paper})`} stroke="var(--industry-art-outline)" />
      <path d="M17 20h13m-13 6h8m-8 19h11" stroke="var(--industry-art-lavender)" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(34 33)">
        <path d="m-4-16 8 0 1 5 4 2 5-2 4 7-4 3v5l4 3-4 7-5-2-4 2-1 5h-8l-1-5-4-2-5 2-4-7 4-3v-5l-4-3 4-7 5 2 4-2Z" fill={`url(#${body})`} stroke="var(--brand-deep)" strokeWidth="0.7" />
        <circle r="7" fill="var(--industry-art-gold)" stroke="var(--industry-art-gold-ink)" strokeWidth="0.6" />
        <circle r="3" fill="var(--card)" />
      </g>
    </g>}
    {kind === 'business' && <g>
      <rect x="23" y="11" width="18" height="12" rx="4" fill="none" stroke="var(--industry-art-lavender)" strokeWidth="4" />
      <rect x="10" y="21" width="44" height="31" rx="6" fill={`url(#${body})`} stroke="var(--brand-deep)" strokeWidth="0.7" />
      <path d="M10 28a6 6 0 0 0 6 6h32a6 6 0 0 0 6-6" fill="none" stroke="var(--industry-art-lavender)" strokeWidth="1.5" />
      <rect x="28" y="29" width="8" height="10" rx="2" fill="var(--industry-art-gold)" stroke="var(--industry-art-gold-ink)" strokeWidth="0.6" />
      <path d="M18 45h8" stroke="var(--industry-art-lavender)" strokeWidth="2" strokeLinecap="round" />
    </g>}
  </svg>;
}
