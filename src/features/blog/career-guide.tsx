'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BriefcaseBusiness, ChevronRight, FileText } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { cn, formatDate, formatTime } from '@/lib/utils';
import { ArticleBody } from './article-body';
import { blog } from './service';
import { articleLink, Artwork, BlogState, categoryLink, guide, Pager } from './shared';

function Promotions() {
  return <aside className="grid content-start gap-5 sm:grid-cols-2 lg:sticky lg:top-24 lg:grid-cols-1">
    {[
      { href: '/jobs', title: 'Tìm cơ hội mới cho sự nghiệp của bạn', action: 'Tìm việc ngay', Icon: BriefcaseBusiness, image: '/images/image 15.png', color: 'from-footer to-primary' },
      { href: '/candidate/cv/templates', title: 'Tạo CV nổi bật với mẫu chuyên nghiệp', action: 'Khám phá mẫu CV', Icon: FileText, image: '/images/image 16.png', color: 'from-info-foreground to-footer' },
    ].map(({ href, title, action, Icon, image, color }) =>
      <Link key={href} href={href} className={cn('group relative isolate flex min-h-80 flex-col overflow-hidden rounded-2xl bg-linear-to-br p-6 text-white', color)}>
        <span className="flex items-center gap-2 text-sm font-semibold"><Icon size={18} />TalentAI</span>
        <span className="mt-4 max-w-60 text-2xl leading-tight font-bold text-balance">{title}</span>
        <span className="absolute right-0 bottom-0 -z-10 size-52 rounded-full bg-brand-bright/60 blur-3xl" />
        <Image src={image} width={170} height={200} alt="" className="absolute right-1 bottom-7 -z-10 w-36 -rotate-6 transition-transform group-hover:rotate-0" />
        <span className="mt-auto flex items-center justify-center gap-3 rounded-xl bg-white py-3 text-sm font-semibold text-primary">{action}<ArrowRight size={16} /></span>
      </Link>)}
  </aside>;
}

function ArticleList({ category, page }: { category?: string; page: number }) {
  const router = useRouter();
  const posts = useQuery({ queryKey: ['blog', 'posts', category, page], queryFn: () => blog.posts(page, 10, category), retry: false });
  if (!posts.data) return <BlogState loading={posts.isPending} retry={() => posts.refetch()} />;
  return <>
    {!posts.data.items.length && <BlogState empty="Chưa có bài viết trong chuyên mục này." />}
    <div className="divide-y divide-border">{posts.data.items.map((post, i) => (
      <article key={post.id} className="group relative grid grid-cols-[minmax(0,1fr)_28%] items-center gap-4 py-6 sm:grid-cols-[minmax(0,1fr)_168px] sm:gap-8">
        <div className="space-y-2 wrap-anywhere">
          <Link href={categoryLink(post.category?.slug)} className="relative z-10 text-xs font-semibold text-primary uppercase hover:underline">{post.category?.name ?? 'Cẩm nang'}</Link>
          <h2 className="text-base leading-snug font-semibold group-hover:text-primary sm:text-xl">
            <Link href={articleLink(post.slug)} className="after:absolute after:inset-0">{post.title}</Link>
          </h2>
          <p className="text-xs text-muted-foreground">TalentAI　·　{formatDate(post.firstPublishedAt)}</p>
          {post.excerpt && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>}
        </div>
        <Artwork cover={post.coverImage} index={i} className="pointer-events-none aspect-square sm:aspect-4/3" />
      </article>))}
    </div>
    <Pager page={page} total={posts.data.meta.totalPages} go={next => router.push(categoryLink(category) + (category ? '&' : '?') + 'page=' + next)} />
  </>;
}

export function CareerGuide({ detail = false }: { detail?: boolean }) {
  const { slug } = useParams<{ slug: string }>();
  const params = useSearchParams();
  const page = Math.min(10000, Math.max(1, parseInt(params.get('page') ?? '1', 10) || 1));
  const categories = useQuery({ queryKey: ['blog', 'categories'], queryFn: blog.categories, retry: false });
  const article = useQuery({ queryKey: ['blog', 'article', slug], queryFn: () => blog.article(slug), enabled: detail, retry: false });
  const post = article.data;
  const category = detail ? post?.category?.slug : params.get('category') || undefined;
  const title = categories.data?.find(item => item?.slug === category)?.name ?? 'Cẩm nang nghề nghiệp';
  const missing = article.error instanceof ApiError && article.error.status === 404;

  return <main className={cn('min-h-[65vh] py-6 sm:py-10', detail && 'bg-card')}>
    <div className="ui-container">
      <nav aria-label="Chuyên mục" className="mb-7 flex gap-2 overflow-x-auto pb-2 text-sm whitespace-nowrap">
        {[{ id: 'all', name: 'Tất cả', slug: undefined }, ...(categories.data ?? [])].map(item => item &&
          <Link key={item.id} href={categoryLink(item.slug)} aria-current={category === item.slug ? 'page' : undefined}
            className="rounded-full border border-border bg-card px-4 py-2 hover:border-primary aria-[current]:border-primary aria-[current]:bg-secondary aria-[current]:font-semibold aria-[current]:text-primary">
            {item.name}
          </Link>)}
        {categories.isError && <button onClick={() => categories.refetch()} className="text-primary">Tải lại chuyên mục</button>}
      </nav>
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_332px]">
        {!detail ? <section className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight wrap-anywhere sm:text-4xl">{title}</h1>
          <ArticleList page={page} category={category} />
        </section> : !post ? <div>
          <BlogState loading={article.isPending} retry={missing ? undefined : () => article.refetch()} empty="Bài viết không tồn tại hoặc đã được ẩn." />
          <Link className="block text-center text-primary" href={guide}>Về cẩm nang nghề nghiệp</Link>
        </div> : <article className="min-w-0 wrap-anywhere">
          <title>{post.title + ' | TalentAI'}</title>
          <nav aria-label="Đường dẫn" className="mb-5 flex flex-wrap items-center gap-1 text-sm text-muted-foreground [&>svg]:size-4 [&>svg]:shrink-0 [&>a:hover]:text-primary">
            <Link href="/">Trang chủ</Link><ChevronRight /><Link href={guide}>Cẩm nang nghề nghiệp</Link>
            {post.category && <><ChevronRight /><Link className="max-w-36 truncate" href={categoryLink(category)}>{post.category.name}</Link></>}
            <span className="hidden truncate sm:block"> / {post.title}</span>
          </nav>
          <h1 className="mb-5 text-3xl leading-[1.16] font-bold tracking-tight sm:text-[44px]">{post.title}</h1>
          {post.category && <Link href={categoryLink(category)} className="text-sm font-semibold text-primary uppercase">{post.category.name}</Link>}
          <p className="my-4 text-sm text-muted-foreground">TalentAI　·　{formatDate(post.firstPublishedAt)}, {formatTime(post.firstPublishedAt)}</p>
          {post.coverImage && <Artwork className="mb-6 aspect-video" cover={post.coverImage} index={0} />}
          <ArticleBody html={post.contentHtml} />
        </article>}
        <Promotions />
      </div>
    </div>
  </main>;
}
