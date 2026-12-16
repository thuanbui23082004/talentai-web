import { blogFixtures } from '@/mocks/fixtures/blog';
import type { components } from '@/lib/api/generated/schema';
import type { BlogCommand } from './service';

const store = globalThis as typeof globalThis & { blogPreview?: ReturnType<typeof blogFixtures> };
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const error = (status: number, code: string) => reply({ error: { code, message: code, timestamp: new Date().toISOString() } }, status);

function slugFor(title: string, items: { slug: string }[]) {
  const base = title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
    .replace(/[^a-z0-9]+/g, '-').slice(0, 150).replace(/^-|-$/g, '') || 'blog';
  let slug = base;
  for (let n = 2; items.some(item => item.slug === slug); n++) slug = base + '-' + n;
  return slug;
}

function render(markdown: string) {
  return markdown.replaceAll('&', '&amp;').replaceAll('<', '&lt;').split(/\n+/).map(line => {
    const heading = /^(#{1,6}) /.exec(line);
    const tag = heading ? 'h' + heading[1].length : 'p';
    return '<' + tag + '>' + line.slice(heading?.[0].length ?? 0).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') + '</' + tag + '>';
  }).join('');
}

export async function mockBlog({ admin, resource, key, action, input, file, query }: BlogCommand, actor = '') {
  const { categories, posts, images } = store.blogPreview ??= blogFixtures();
  const now = new Date().toISOString();
  const created = { id: crypto.randomUUID(), createdAt: now, createdBy: actor };
  const updated = { updatedAt: now, updatedBy: actor, version: (input?.version ?? -1) + 1 };
  const missing = () => error(404, 'NOT_FOUND');
  const conflict = () => error(409, 'VERSION_CONFLICT');

  if (file) {
    const url = 'data:' + file.type + ';base64,' + Buffer.from(await file.arrayBuffer()).toString('base64');
    const image = { id: created.id, url, width: 1, height: 1 };
    images.set(image.id, image);
    return reply(image, 201);
  }
  if (resource === 'categories') {
    if (!input) return reply(admin ? categories : categories.map(({ id, slug, name }) => ({ id, slug, name })));
    const name = input.name!;
    if (!key) {
      const item = { ...created, ...updated, name, slug: slugFor(name, categories) };
      categories.push(item);
      return reply(item, 201);
    }
    const category = categories.find(c => c.id === key);
    if (!category) return missing();
    if (input.version !== category.version) return conflict();
    for (const post of posts) if (post.category?.id === key) post.category.name = name;
    return reply(Object.assign(category, updated, { name }));
  }

  const current = posts.find(p => admin ? p.id === key : p.slug === key && p.status === 'PUBLISHED');
  if (key && !current) return missing();
  if (input) {
    if (current && current.version !== input.version) return conflict();
    if (action && ((action === 'hide') !== (current?.status === 'PUBLISHED'))) return error(409, 'INVALID_POST_STATUS');
    if (current?.firstPublishedAt && input.slug && input.slug !== current.slug) return error(409, 'SLUG_LOCKED');
    if (posts.some(p => p !== current && p.slug === input.slug)) return error(409, 'SLUG_ALREADY_EXISTS');
    const status = action === 'publish' ? 'PUBLISHED' : action === 'hide' ? 'HIDDEN' : current?.status ?? 'DRAFT';
    const contentMarkdown = input.contentMarkdown ?? current?.contentMarkdown ?? '';
    if (status === 'PUBLISHED' && !contentMarkdown.trim()) return error(400, 'VALIDATION_FAILED');
    const title = input.title ?? current!.title;
    const categoryId = input.categoryId === undefined ? current?.categoryId ?? null : input.categoryId;
    const coverImageId = input.coverImageId === undefined ? current?.coverImageId ?? null : input.coverImageId;
    const category = categories.find(c => c.id === categoryId);
    const coverImage = images.get(coverImageId ?? '') ?? null;
    if ((categoryId && !category) || (coverImageId && !coverImage)) return missing();
    const item: components['schemas']['BlogAdminPostDetail'] = {
      ...created, ...current, ...updated, title, contentMarkdown, contentHtml: render(contentMarkdown),
      slug: input.slug ?? current?.slug ?? slugFor(title, posts), excerpt: input.excerpt ?? current?.excerpt ?? null,
      categoryId, category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
      coverImage, coverImageId, status, firstPublishedAt: current?.firstPublishedAt ?? (action === 'publish' ? now : null),
      history: [...(current?.history ?? []), { action: action ? status === 'HIDDEN' ? 'HIDDEN' : 'PUBLISHED' : current ? 'UPDATED' : 'CREATED',
        actorId: actor, occurredAt: now, version: updated.version, fromStatus: current?.status ?? null, toStatus: status }],
    };
    if (current) posts.splice(posts.indexOf(current), 1);
    posts.unshift(item);
    return reply(item, current ? 200 : 201);
  }

  function summary(p: typeof posts[number]) {
    const { id, title, slug, excerpt, category, coverImage, firstPublishedAt, status, version, updatedAt } = p;
    return { id, title, slug, excerpt, category, coverImage, firstPublishedAt, ...(admin && { status, version, updatedAt }) };
  }
  if (current) return reply({ ...(admin ? current : summary(current)), contentHtml: render(current.contentMarkdown) });
  const { page, pageSize, status, category } = query;
  const rows = posts.filter(p => admin ? !status || p.status === status :
    p.status === 'PUBLISHED' && (!category || p.category?.slug === category));
  if (!admin) rows.sort((a, b) => b.firstPublishedAt!.localeCompare(a.firstPublishedAt!));
  return reply({ items: rows.slice((page-1)*pageSize, page*pageSize).map(summary),
    meta: { page, pageSize, totalItems: rows.length, totalPages: Math.ceil(rows.length/pageSize) } });
}
