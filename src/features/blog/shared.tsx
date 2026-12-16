'use client';

import { ArrowLeft, ArrowRight, BookOpenText } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Cover } from './service';

export const guide = '/cam-nang-nghe-nghiep';
export const categoryLink = (slug?: string) => slug ? guide + '?category=' + slug : guide;
export const articleLink = (slug: string) => guide + '/' + slug;

export function Artwork({ cover, index, className }: { cover: Cover; index: number; className: string }) {
  const tones = ['bg-footer', 'bg-info-foreground', 'bg-primary', 'bg-brand-bright'];
  return <div className={cn('relative isolate overflow-hidden rounded-xl', tones[index % tones.length], className)}>
    {cover ? <Image unoptimized fill alt="" src={cover.url} className="object-cover transition-transform duration-300 group-hover:scale-105" />
      : <>
        <div className="absolute right-0 bottom-0 size-3/4 rounded-full bg-brand-bright/70 blur-2xl" />
        <Image src={index % 2 ? '/images/image 15.png' : '/images/image 16.png'} alt="" fill sizes="200px"
          className="object-contain pt-2 transition-transform duration-300 group-hover:scale-105" />
      </>}
  </div>;
}

export function BlogState({ loading, retry, empty = 'Chưa có bài viết nào.' }: {
  loading?: boolean; retry?: () => void; empty?: string;
}) {
  if (loading) return <div aria-busy="true" aria-label="Đang tải bài viết" className="space-y-4 py-6">
    {[1,2,3].map(n => <div key={n} className="h-16 rounded-xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
  return <div role={retry ? 'alert' : 'status'} className="flex flex-col items-center gap-3 py-12 text-center text-sm text-muted-foreground">
    <BookOpenText className="size-8 text-primary" />
    {retry ? 'Không tải được nội dung.' : empty}
    {retry && <Button variant="outline" onClick={retry}>Thử lại</Button>}
  </div>;
}

export function Pager({ page, total, go }: { page: number; total: number; go: (page: number) => void }) {
  if (total <= 1 && page === 1) return null;
  return <nav aria-label="Phân trang bài viết" className="flex items-center justify-center gap-4 py-5 text-sm">
    <Button variant="outline" size="icon" aria-label="Trang trước" disabled={page <= 1} onClick={() => go(page - 1)}><ArrowLeft /></Button>
    Trang {page} / {Math.max(total, page)}
    <Button variant="outline" size="icon" aria-label="Trang sau" disabled={page >= total} onClick={() => go(page + 1)}><ArrowRight /></Button>
  </nav>;
}
