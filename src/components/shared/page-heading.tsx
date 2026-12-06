import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type HeadingTone = 'default' | 'inverse';

// Keep typography on the shared elements so legacy feature selectors cannot
// change the page heading scale. Classes still control placement and layout.
export function PageTitle({ className, style, tone = 'default', ...props }: ComponentProps<'h1'> & { tone?: HeadingTone }) {
    return <h1 {...props} data-page-title className={cn('min-w-0 break-words', className)} style={{
        ...style,
        fontSize: 'var(--page-title-size)',
        lineHeight: 'var(--page-title-line-height)',
        fontWeight: 'var(--page-title-weight)',
        letterSpacing: 'var(--page-title-tracking)',
        color: tone === 'inverse' ? 'var(--card)' : 'var(--foreground)',
    }} />;
}

export function PageDescription({ className, style, tone = 'default', ...props }: ComponentProps<'p'> & { tone?: HeadingTone }) {
    return <p {...props} data-page-description className={cn('min-w-0 break-words', className)} style={{
        ...style,
        marginTop: 'var(--page-description-gap)',
        fontSize: 'var(--page-description-size)',
        lineHeight: 'var(--page-description-line-height)',
        fontWeight: 400,
        letterSpacing: 'normal',
        color: tone === 'inverse' ? 'var(--page-description-inverse)' : 'var(--muted-foreground)',
    }} />;
}
