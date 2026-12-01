import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

export function CandidateAvatar({ name, src, className }: { name: string; src?: string; className?: string }) {
    const url = src?.trim();
    const image = url && (/^https?:\/\//i.test(url) || /^\/(?!\/)/.test(url)) ? url : undefined;
    return <span className={cn('inline-flex shrink-0 overflow-hidden rounded-full', className)} aria-hidden="true"><Avatar name={name} src={image} className="size-full rounded-[inherit] bg-transparent [font-size:inherit] [font-weight:inherit] ring-0" /></span>;
}
