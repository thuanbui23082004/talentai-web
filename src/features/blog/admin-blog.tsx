'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ExternalLink, EyeOff, FolderOpen, PencilLine, Plus, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { cn, formatDate, formatTime } from '@/lib/utils';
import { blog, blogError, type AdminPost, type Status } from './service';
import { articleLink, Artwork, BlogState, Pager } from './shared';
import { Categories, Editor } from './editor';

const states = {
  DRAFT: { label: 'Bản nháp', tone: 'bg-secondary text-primary' },
  PUBLISHED: { label: 'Đã đăng', tone: 'bg-success/10 text-success' },
  HIDDEN: { label: 'Đã ẩn', tone: 'bg-muted text-muted-foreground' },
};
type Dialog = { kind: 'categories' } | { kind: 'editor'; id?: string } | { kind: 'status'; post: AdminPost };

export function AdminBlog() {
  const cache = useQueryClient();
  const [status, setStatus] = useState<Status>();
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog>();
  const [notice, setNotice] = useState('');
  const posts = useQuery({ queryKey: ['blog', 'admin', status, page], queryFn: () => blog.adminPosts(page, status), retry: false });

  function saved(message: string) {
    if (dialog?.kind === 'editor' && !dialog.id) { setStatus('DRAFT'); setPage(1); }
    if (dialog?.kind === 'status' && status && posts.data?.items.length === 1 && page > 1) setPage(page - 1);
    setDialog(undefined);
    setNotice(message);
    void cache.invalidateQueries({ queryKey: ['blog'] });
  }
  const change = useMutation({
    mutationFn: blog.changeStatus,
    onSuccess: item => saved(item.status === 'PUBLISHED' ? 'Đã xuất bản bài viết.' : 'Đã ẩn bài viết.'),
  });
  const target = dialog?.kind === 'status' ? dialog.post : undefined;
  const hide = target?.status === 'PUBLISHED';

  return <section className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="grid gap-1">
        <h1>Quản lý blog</h1>
        <p className="text-sm text-muted-foreground">Bài viết và chuyên mục trong Cẩm nang nghề nghiệp</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="px-3" onClick={() => setDialog({ kind: 'categories' })}><FolderOpen />Chuyên mục</Button>
        <Button className="px-3" onClick={() => setDialog({ kind: 'editor' })}><Plus />Viết bài</Button>
      </div>
    </div>
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl bg-success/10 px-4 py-3 text-success"><CheckCircle2 size={17} />{notice}</div>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Trạng thái bài viết" className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-muted p-1">
        {([undefined, 'DRAFT', 'PUBLISHED', 'HIDDEN'] as const).map(value =>
          <button key={value ?? 'all'} aria-pressed={value === status}
            className="min-h-10 shrink-0 cursor-pointer rounded-lg px-3 text-muted-foreground hover:text-primary aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm"
            onClick={() => { setStatus(value); setPage(1); setNotice(''); }}>{value ? states[value].label : 'Tất cả'}</button>)}
      </div>
      {posts.data && <span className="text-sm text-muted-foreground">{posts.data.meta.totalItems} bài viết</span>}
    </div>
    {!posts.data?.items.length ? <BlogState loading={posts.isPending} retry={posts.isError ? () => posts.refetch() : undefined}
      empty={status ? 'Chưa có bài viết ở trạng thái này.' : 'Chưa có bài viết. Chọn “Viết bài” để tạo bản nháp đầu tiên.'} /> :
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        <div className="hidden grid-cols-[minmax(0,1fr)_110px_115px_180px] gap-4 bg-muted/60 px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase xl:grid">
          <span>Bài viết</span><span>Trạng thái</span><span>Cập nhật</span><span className="text-right">Thao tác</span>
        </div>
        {posts.data.items.map((post, index) => <article key={post.id}
          className="grid grid-cols-[auto_1fr] items-center gap-4 p-4 hover:bg-muted/25 xl:grid-cols-[minmax(0,1fr)_110px_115px_180px] xl:px-5">
          <div className="col-span-2 flex min-w-0 items-center gap-4 xl:col-span-1">
            <Artwork cover={post.coverImage} index={index} className="h-16 w-20 shrink-0" />
            <div className="min-w-0 space-y-1">
              <span className="block truncate text-xs font-medium text-primary">{post.category?.name ?? 'Không phân loại'}</span>
              <button className="line-clamp-2 cursor-pointer text-left wrap-anywhere hover:text-primary"
                onClick={() => setDialog({ kind: 'editor', id: post.id })}><strong>{post.title}</strong></button>
            </div>
          </div>
          <span className={cn('inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold', states[post.status].tone)}>
            <span className="size-1.5 rounded-full bg-current" />{states[post.status].label}
          </span>
          <time className="text-right text-xs text-muted-foreground xl:text-left" dateTime={post.updatedAt}>
            {formatDate(post.updatedAt)} <span className="xl:block">{formatTime(post.updatedAt)}</span>
          </time>
          <div className="col-span-2 flex items-center justify-end gap-1 xl:col-span-1">
            {post.status === 'PUBLISHED' && <Link className="rounded-lg p-3 text-muted-foreground hover:bg-muted" target="_blank"
              aria-label={'Xem bài ' + post.title} href={articleLink(post.slug)}><ExternalLink size={16} /></Link>}
            <Button size="icon" variant="ghost" aria-label={'Sửa bài ' + post.title} onClick={() => setDialog({ kind: 'editor', id: post.id })}><PencilLine /></Button>
            <Button variant={post.status === 'PUBLISHED' ? 'outline' : 'secondary'} className="px-3" onClick={() => {
              change.reset(); setDialog({ kind: 'status', post });
            }}>{post.status === 'PUBLISHED' ? <><EyeOff />Ẩn bài</> : <><Send />Xuất bản</>}</Button>
          </div>
        </article>)}
      </div>}
    {posts.data && <Pager page={page} total={posts.data.meta.totalPages} go={setPage} />}
    <Modal open={!!dialog} onOpenChange={open => { if (!open && !change.isPending) setDialog(undefined); }}>
      {dialog?.kind === 'categories' && <Categories saved={saved} />}
      {dialog?.kind === 'editor' && <Editor id={dialog.id} saved={saved} />}
      {target && <ModalContent title={hide ? 'Ẩn bài viết?' : 'Xuất bản bài viết?'}
        description={hide ? 'Bài viết sẽ biến mất khỏi cẩm nang và trang chủ. Bạn có thể đăng lại sau.' : 'Bài viết sẽ hiển thị công khai trên TalentAI.'}>
        <p className="font-semibold wrap-anywhere">{target.title}</p>
        {change.error && <p role="alert" className="mt-3 text-destructive">{blogError(change.error)}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" disabled={change.isPending} onClick={() => setDialog(undefined)}>Quay lại</Button>
          <Button variant={hide ? 'destructive' : 'primary'} disabled={change.isPending} onClick={() => change.mutate(target)}>
            {hide ? 'Xác nhận ẩn' : 'Xác nhận đăng'}
          </Button>
        </div>
      </ModalContent>}
    </Modal>
  </section>;
}
