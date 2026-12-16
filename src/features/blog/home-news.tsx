'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/utils';
import { articleLink, Artwork, BlogState, guide } from './shared';
import { blog } from './service';

export function HomeNews() {
  const news = useQuery({ queryKey: ['blog', 'home'], queryFn: () => blog.posts(1, 2), retry: false });
  return <section id="news" className="scroll-mt-8">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold text-primary sm:text-3xl">Tin tức & cẩm nang</h2>
      <Link href={guide} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
        Xem tất cả <ArrowRight size={16} />
      </Link>
    </div>
    <p className="mt-2 text-sm text-muted-foreground">Góc chia sẻ giúp bạn tự tin hơn trên hành trình sự nghiệp.</p>
    {!news.data?.items.length ? <BlogState loading={news.isPending} retry={news.isError ? () => news.refetch() : undefined} /> :
      <div className="mt-7 grid gap-8 md:grid-cols-2">
        {news.data.items.map((post, index) => <article key={post.id} className="group relative min-w-0">
          {post.coverImage ? <Artwork cover={post.coverImage} index={index} className="h-56 rounded-2xl sm:h-64" /> :
            <div className={'relative isolate h-56 overflow-hidden rounded-2xl p-6 text-white sm:h-64 ' + (index ? 'bg-info-foreground' : 'bg-footer')}>
              <p className="line-clamp-1 text-[10px] font-semibold tracking-widest text-white/80 uppercase">TalentAI · {post.category?.name ?? 'Cẩm nang'}</p>
              <p className="relative z-10 mt-5 line-clamp-4 w-2/3 text-xl leading-tight font-extrabold wrap-anywhere sm:text-2xl">
                {post.title}
              </p>
              <div className="absolute right-0 bottom-0 size-56 rounded-full bg-brand-bright/50 blur-2xl" />
              <Image src={index ? '/images/image 15.png' : '/images/image 16.png'} width={578} height={728} alt=""
                className="absolute -right-2 -bottom-5 w-1/3 max-w-48 transition-transform group-hover:scale-105" />
            </div>}
          <p className="mt-4 text-xs text-muted-foreground">{formatDate(post.firstPublishedAt)} · TalentAI</p>
          <h3 className="mt-2 line-clamp-2 text-lg leading-snug font-semibold wrap-anywhere group-hover:text-primary sm:text-xl">{post.title}</h3>
          <Link href={articleLink(post.slug)} className="mt-3 inline-flex min-h-11 items-center gap-3 text-sm font-semibold text-primary after:absolute after:inset-0">
            Đọc thêm <ArrowRight size={16} />
          </Link>
        </article>)}
      </div>}
  </section>;
}
