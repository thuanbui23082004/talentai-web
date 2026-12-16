import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleBlog } from '@/server/bff/blog/service';
import { mockBlog } from '@/server/bff/blog/mock';
import { csrfTokenFor } from '@/server/bff/auth/cookies';

const gateway = 'http://localhost:3000/api/v1';
const request = (path: string, method = 'GET') => new Request('http://localhost/api/bff/' + path, { method });
const query = { page: 1, pageSize: 10 };
const admin = { resource: 'posts', admin: true, query };
const actor = '10000000-0000-4000-8000-000000000001';

afterEach(() => { vi.unstubAllGlobals(); });

describe('blog BFF', () => {
  it('checks role and CSRF and forwards exactly one versioned admin operation', async () => {
    let role = 'CANDIDATE';
    const writes: Request[] = [];
    vi.stubGlobal('fetch', async (url: URL | string, init: RequestInit) => {
      if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: {
        id: actor, email: 'test@example.com', displayName: 'Editor', status: 'ACTIVE', roles: [role],
      } } });
      writes.push(new Request(url, init));
      return Response.json({ error: { code: 'VERSION_CONFLICT', message: 'private' } }, { status: 409 });
    });
    const publish = (csrf: string) => handleBlog(new Request('http://localhost/api/bff/admin/blog/posts/' + actor + '/publish', {
      method: 'POST', headers: { cookie: 'access_token=test', 'X-CSRF-Token': csrf },
      body: JSON.stringify({ version: 7, status: 'HIDDEN' }),
    }), gateway);
    const token = csrfTokenFor({ access: 'test' });
    expect((await publish(token)).status).toBe(403);
    role = 'ADMIN';
    expect((await publish('bad')).status).toBe(403);
    expect(writes).toHaveLength(0);
    const res = await publish(token);
    expect(res.status).toBe(409);
    expect(await res.text()).not.toContain('private');
    expect(writes).toHaveLength(1);
    expect(writes[0].url).toBe(gateway + '/admin/blog/posts/' + actor + '/publish');
    expect(writes[0].headers.get('authorization')).toBe('Bearer test');
    expect(await writes[0].json()).toEqual({ version: 7 });
  });

  it('rejects invalid input and unauthenticated admin requests before calling the gateway', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect((await handleBlog(request('admin/blog/posts'), gateway)).status).toBe(401);
    expect((await handleBlog(request('blog/posts', 'POST'), gateway)).status).toBe(405);
    expect((await handleBlog(request('blog/posts?page=0'), gateway)).status).toBe(400);
    expect((await handleBlog(request('blog/posts?pageSize=101'), gateway)).status).toBe(400);
    expect((await handleBlog(request('blog/posts/foo%2Fbar'), gateway)).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('only forwards public filters and removes admin fields from a gateway response', async () => {
    const fetch = vi.fn(async () => Response.json({
      items: [{ id: actor, title: 'CV', slug: 'cv', firstPublishedAt: '2026-10-20T00:00:00Z',
        createdBy: actor, contentMarkdown: 'private', history: [] }],
      meta: { page: 1, pageSize: 2, totalPages: 1, totalItems: 1 },
    }));
    vi.stubGlobal('fetch', fetch);
    const response = await handleBlog(request('blog/posts?pageSize=2&status=DRAFT&category=cv'), gateway);
    expect(fetch).toHaveBeenCalledWith(new URL(gateway + '/blog/posts?page=1&pageSize=2&category=cv'), expect.objectContaining({ method: 'GET' }));
    expect((await response.json()).items[0]).toEqual({ id: actor, title: 'CV', slug: 'cv',
      firstPublishedAt: '2026-10-20T00:00:00Z', excerpt: null, coverImage: null, category: null });
  });

  it('does not fall back to fixtures when the service is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect((await handleBlog(request('blog/posts'), gateway)).status).toBe(502);
  });

  it('paginates published posts and filters by category', async () => {
    const page = await (await handleBlog(request('blog/posts?pageSize=1&page=2'))).json();
    expect(page.items).toHaveLength(1);
    expect(page.meta.totalPages).toBe(2);
    const filtered = await (await handleBlog(request('blog/posts?category=bi-kip-tim-viec'))).json();
    expect(filtered.items.map((item: {slug: string}) => item.slug)).toEqual(['cv-ro-rang']);
  });

  it('requires content, rejects stale edits, locks the published slug and keeps hidden posts private', async () => {
    const item = await (await mockBlog({ ...admin, input: { title: 'Bài thử nghiệm' } }, actor)).json();
    const edit = { ...admin, key: item.id };
    const read = () => handleBlog(request('blog/posts/' + item.slug));
    expect((await read()).status).toBe(404);
    expect((await mockBlog({ ...edit, action: 'publish', input: { version: 0 } }, actor)).status).toBe(400);
    await mockBlog({ ...edit, input: { version: 0, contentMarkdown: '## Mục 1' } }, actor);
    expect((await mockBlog({ ...edit, input: { version: 0, title: 'X' } }, actor)).status).toBe(409);
    await mockBlog({ ...edit, action: 'publish', input: { version: 1 } }, actor);
    expect((await (await read()).json()).contentHtml).toContain('<h2>Mục 1</h2>');
    expect((await mockBlog({ ...edit, input: { version: 2, slug: 'new' } }, actor)).status).toBe(409);
    await mockBlog({ ...edit, action: 'hide', input: { version: 2 } }, actor);
    expect((await read()).status).toBe(404);
  });
});
