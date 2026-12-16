import { z } from 'zod';
import { getBackendTimeoutMs } from '@/lib/env';
import { hasValidCsrf, isTrustedOrigin } from '../auth/cookies';
import { readRequestIdentity } from '../auth/session';
import { apiError } from '../responses';
import { mockBlog } from './mock';

const slug = z.string().max(160).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const id = z.string().uuid();
const version = z.number().int().nonnegative();
const title = z.string().trim().min(1).max(200);
const name = z.string().trim().min(1).max(100);
const draft = z.object({
  title, slug: slug.optional(), excerpt: z.string().max(500).optional(),
  contentMarkdown: z.string().max(100000).optional(),
  categoryId: id.nullish(), coverImageId: id.nullish(),
});
const filters = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['DRAFT', 'PUBLISHED', 'HIDDEN']).optional(),
  category: slug.optional(),
});
const category = z.object({ id, name, slug });
const cover = z.object({
  id, url: z.string().url().startsWith('https://'), width: z.number(), height: z.number(),
});
const post = z.object({
  id, title, slug, excerpt: z.string().nullish().default(null),
  coverImage: cover.nullish().default(null), category: category.nullish().default(null),
  firstPublishedAt: z.string(),
});
const meta = z.object({ page: z.number(), pageSize: z.number(), totalItems: z.number(), totalPages: z.number() });

export type BlogCommand = {
  admin: boolean;
  resource: string;
  key?: string;
  action?: string;
  query: z.infer<typeof filters>;
  input?: Partial<z.infer<typeof draft>> & { version?: number; name?: string };
  file?: File;
};

const invalid = () => apiError(400, 'VALIDATION_FAILED', 'Dữ liệu blog không hợp lệ.');

export async function handleBlog(request: Request, gateway?: string) {
  const url = new URL(request.url);
  const route = /^\/api\/bff\/(admin\/)?blog\/(categories|posts|media)(?:\/([^/]+))?(?:\/(publish|hide))?$/.exec(url.pathname);
  if (!route) return apiError(404, 'NOT_FOUND', 'Không tìm thấy đường dẫn.');
  const [, prefix, resource, key, action] = route;
  const admin = Boolean(prefix);
  const { method } = request;
  const reading = method === 'GET';
  const posts = resource === 'posts';
  const media = resource === 'media';
  if (key && !(admin ? id : slug).safeParse(key).success) return invalid();
  if ((!admin && (!reading || media || action || (!posts && key))) ||
      (media && (key || method !== 'POST')) ||
      (action && (!posts || method !== 'POST')) ||
      (!media && !action && (reading ? key && !posts : method !== (key ? 'PATCH' : 'POST'))))
    return apiError(405, 'BAD_REQUEST', 'Thao tác không được hỗ trợ.');

  const identity = admin ? await readRequestIdentity(request) : null;
  if (admin && !identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
  if (admin && identity?.user.role !== 'admin') return apiError(403, 'FORBIDDEN', 'Cần quyền quản trị.');
  if (!reading && (!isTrustedOrigin(request) || !hasValidCsrf(request)))
    return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');

  const params = filters.safeParse(Object.fromEntries(url.searchParams));
  if (!params.success) return invalid();
  const query = params.data;
  const command: BlogCommand = { admin, resource, key, action, query };
  const headers = new Headers({ Accept: 'application/json' });
  if (identity) headers.set('Authorization', 'Bearer ' + identity.access);
  let body: FormData | string | undefined;
  if (media) {
    const limit = 5 * 1024 * 1024;
    if (Number(request.headers.get('content-length')) > limit + 65536) return apiError(413, 'VALIDATION_FAILED', 'Ảnh quá lớn.');
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File) || !file.size || !['image/jpeg','image/png','image/webp'].includes(file.type)) return invalid();
    if (file.size > limit) return apiError(413, 'VALIDATION_FAILED', 'Ảnh quá lớn.');
    command.file = file;
    body = new FormData();
    body.set('file', file);
  } else if (!reading) {
    const schema = action ? z.object({ version }) :
      posts ? (key ? draft.partial().extend({ version }) : draft) :
      key ? z.object({ version, name }) : z.object({ name });
    const result = schema.safeParse(await request.json().catch(() => null));
    if (!result.success) return invalid();
    command.input = result.data;
    body = JSON.stringify(result.data);
    headers.set('Content-Type', 'application/json');
  }
  if (!gateway) return mockBlog(command, identity?.userId);
  const upstream = new URL(gateway.replace(/\/$/, '') + url.pathname.slice('/api/bff'.length));
  if (posts && reading && !key) {
    upstream.searchParams.set('page', String(query.page));
    upstream.searchParams.set('pageSize', String(query.pageSize));
    if (admin && query.status) upstream.searchParams.set('status', query.status);
    if (!admin && query.category) upstream.searchParams.set('category', query.category);
  }
  try {
    const res = await fetch(upstream, { headers, method, body, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(getBackendTimeoutMs(media ? 30000 : 8000)) });
    const data = await res.json();
    const options = { status: res.status, headers: { 'Cache-Control': 'no-store' } };
    if (!res.ok) {
      const code = z.string().regex(/^[A-Z_]+$/).catch('SERVICE_UNAVAILABLE').parse(data?.error?.code);
      return Response.json({ error: { code, message: 'Yêu cầu blog không thành công.', timestamp: new Date().toISOString() } }, options);
    }
    // Public responses must never expose Markdown, actor IDs or action history.
    const schema = media ? cover : admin ? null : !posts ? z.array(category)
      : key ? post.extend({ contentHtml: z.string() }) : z.object({ items: z.array(post), meta });
    return Response.json(schema ? schema.parse(data) : data, options);
  } catch {
    return apiError(502, 'SERVICE_UNAVAILABLE', 'Không thể kết nối dịch vụ blog.');
  }
}
