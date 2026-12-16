'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { History, ImagePlus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ModalContent } from '@/components/ui/modal';
import { formatDate, formatTime } from '@/lib/utils';
import { Artwork, BlogState } from './shared';
import { blog, blogError, type Category, type Draft } from './service';

const field = 'mt-2 block min-h-11 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-muted';
const actions = { CREATED: 'Tạo nháp', UPDATED: 'Cập nhật', PUBLISHED: 'Xuất bản', HIDDEN: 'Ẩn bài' };

function useCategories() {
  return useQuery({ queryKey: ['blog', 'adminCategories'], queryFn: blog.adminCategories, retry: false });
}

export function Categories({ saved }: { saved: (message: string) => void }) {
  const categories = useCategories();
  const [editing, setEditing] = useState<Category>();
  const [name, setName] = useState('');
  const save = useMutation({
    mutationFn: () => blog.saveCategory(name.trim(), editing),
    onSuccess: () => saved(editing ? 'Đã đổi tên chuyên mục.' : 'Đã thêm chuyên mục.'),
  });
  return <ModalContent title="Chuyên mục" description="Đổi tên chuyên mục vẫn giữ nguyên đường dẫn hiện tại.">
    <form className="flex gap-2" onSubmit={event => { event.preventDefault(); save.mutate(); }}>
      <input aria-label="Tên chuyên mục" placeholder="Tên chuyên mục" maxLength={100} className={field + ' mt-0 min-w-0'}
        value={name} onChange={event => setName(event.target.value)} required />
      <Button type="submit" disabled={!name.trim() || save.isPending}>{editing ? 'Đổi tên' : 'Thêm'}</Button>
    </form>
    {save.error && <p className="mt-2 text-destructive" role="alert">{blogError(save.error)}</p>}
    <div className="mt-5 divide-y divide-border">
      {categories.data?.length ? categories.data.map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-2">
        <span className="min-w-0 wrap-anywhere">{item.name}<small className="block text-muted-foreground">/{item.slug}</small></span>
        <Button variant="ghost" disabled={save.isPending} onClick={() => {
          const next = item === editing ? undefined : item;
          setEditing(next); setName(next?.name ?? ''); save.reset();
        }}>{item === editing ? 'Bỏ chọn' : 'Sửa'}</Button>
      </div>) : <BlogState loading={categories.isPending} retry={categories.isError ? () => categories.refetch() : undefined} empty="Chưa có chuyên mục." />}
    </div>
  </ModalContent>;
}

export function Editor({ id, saved }: { id?: string; saved: (message: string) => void }) {
  const current = useQuery({ queryKey: ['blog', 'draft', id], queryFn: () => blog.draft(id!), enabled: !!id,
    retry: false, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false });
  return <ModalContent title={id ? 'Chỉnh sửa bài viết' : 'Viết bài mới'} className="max-w-5xl"
    description={current.data?.status === 'PUBLISHED' ? 'Thay đổi sẽ hiển thị công khai ngay khi lưu.' : 'Lưu bài trước khi xuất bản từ danh sách.'}>
    {id && !current.data ? <BlogState loading={current.isPending} retry={() => current.refetch()} /> :
      <PostForm initial={current.data} saved={saved} />}
  </ModalContent>;
}

function PostForm({ initial, saved }: { initial?: Draft; saved: (message: string) => void }) {
  // Keep the version that was opened, even if the query cache is refreshed while editing.
  const [draft] = useState(initial);
  const categories = useCategories();
  const [cover, setCover] = useState(draft?.coverImage);
  const [invalid, setInvalid] = useState('');
  const upload = useMutation({ mutationFn: blog.upload, onSuccess: image => setCover(image) });
  const save = useMutation({
    mutationFn: (form: FormData) => blog.save({
      title: String(form.get('title')).trim(),
      slug: String(form.get('slug') ?? '').trim() || undefined,
      contentMarkdown: String(form.get('markdown')),
      excerpt: String(form.get('excerpt')).trim(),
      categoryId: categories.data ? String(form.get('category') ?? '') || null : draft?.categoryId,
      coverImageId: cover?.id ?? null,
    }, draft),
    onSuccess: () => saved(draft ? 'Đã cập nhật bài viết.' : 'Đã lưu bản nháp.'),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(new FormData(event.currentTarget));
  }
  const busy = upload.isPending || save.isPending;
  return <form onSubmit={submit} className="space-y-5 text-sm">
    <fieldset disabled={busy} className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_260px] [&_label]:block [&_label]:font-semibold">
      <div className="min-w-0 space-y-4">
        <label>Tiêu đề bài viết
          <input name="title" className={field} placeholder="Nhập tiêu đề" required pattern=".*\S.*" maxLength={200} defaultValue={draft?.title} />
        </label>
        <label>Đường dẫn
          <input name="slug" disabled={!!draft?.firstPublishedAt} className={field} maxLength={160}
            defaultValue={draft?.slug} placeholder="Tự tạo theo tiêu đề" pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Chữ thường, số và dấu gạch ngang" />
        </label>
        <label>Tóm tắt
          <textarea name="excerpt" className={field} rows={3} maxLength={500} defaultValue={draft?.excerpt ?? ''} placeholder="Giới thiệu ngắn cho danh sách bài viết" />
        </label>
        <label>Nội dung Markdown
          <textarea name="markdown" className={field + ' leading-relaxed'} rows={10} maxLength={100000} required={draft?.status === 'PUBLISHED'}
            defaultValue={draft?.contentMarkdown} placeholder="Viết nội dung bài tại đây…" />
        </label>
        <p className="text-xs text-muted-foreground">Dùng ## cho tiêu đề mục, ### cho mục con và **chữ đậm** để nhấn mạnh.</p>
      </div>
      <div className="min-w-0 space-y-5">
        {categories.data ? <label>Chuyên mục
          <select className={field} name="category" defaultValue={draft?.categoryId ?? ''}>
            <option value="">Không phân loại</option>
            {categories.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label> : <BlogState loading={categories.isPending} retry={() => categories.refetch()} />}
        <div className="space-y-2">
          <span className="font-semibold">Ảnh bìa</span>
          {cover && <Artwork cover={cover} index={0} className="aspect-video" />}
          <label className="relative cursor-pointer rounded-xl border border-dashed border-primary/40 bg-secondary/50 px-3 py-5 text-center text-primary focus-within:ring-2">
            <ImagePlus className="mx-auto mb-2 size-5" />{upload.isPending ? 'Đang tải…' : cover ? 'Đổi ảnh' : 'Tải ảnh bìa'}
            <input type="file" className="absolute inset-0 w-full cursor-pointer opacity-0" accept="image/jpeg,image/png,image/webp"
              onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                upload.reset();
                if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5242880) {
                  setInvalid('Chọn ảnh JPEG, PNG hoặc WebP tối đa 5 MB.'); return;
                }
                setInvalid(''); upload.mutate(file);
              }} />
          </label>
          <p className="text-xs text-muted-foreground">JPEG, PNG hoặc WebP · Tối đa 5 MB</p>
          {cover && <Button type="button" variant="ghost" onClick={() => setCover(null)}><Trash2 />Gỡ ảnh</Button>}
          {(invalid || upload.error) && <p role="alert" className="text-destructive">{invalid || blogError(upload.error)}</p>}
        </div>
        {draft && <details>
          <summary className="flex cursor-pointer items-center gap-2 font-semibold"><History size={16} />Lịch sử ({draft.history.length})</summary>
          {draft.history.slice().reverse().map(row => <div className="mt-3 border-l-2 border-primary/30 pl-3" key={row.version}>
            {actions[row.action]}<small className="block text-muted-foreground">{formatDate(row.occurredAt)} · {formatTime(row.occurredAt)}</small>
          </div>)}
        </details>}
      </div>
    </fieldset>
    {save.error && <p role="alert" className="text-destructive">{blogError(save.error)}</p>}
    <div className="flex justify-end border-t border-border pt-4">
      <Button type="submit" disabled={busy}><Save />{draft ? 'Lưu thay đổi' : 'Lưu bản nháp'}</Button>
    </div>
  </form>;
}
