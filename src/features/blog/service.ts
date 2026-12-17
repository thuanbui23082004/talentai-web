import { apiClient, ApiError } from '@/lib/api';
import type { components } from '@/lib/api/generated/schema';
import { adminWorkspaceHeaders as headers } from '@/lib/api/workspace';

type Schema = components['schemas'];
export type Post = Schema['BlogPublicPost'];
export type AdminPost = Schema['BlogAdminPost'];
export type Draft = Schema['BlogAdminPostDetail'];
export type Category = Schema['BlogAdminCategory'];
export type Status = AdminPost['status'];
export type Cover = Schema['BlogCoverImage'];

const messages: Record<string, string> = {
  SLUG_ALREADY_EXISTS: 'Đường dẫn này đã được sử dụng. Hãy chọn đường dẫn khác.',
  SLUG_LOCKED: 'Đường dẫn đã được cố định từ lần xuất bản đầu tiên.',
  INVALID_POST_STATUS: 'Trạng thái bài đã thay đổi. Hãy tải lại danh sách.',
  VERSION_CONFLICT: 'Dữ liệu đã thay đổi. Hãy sao chép nội dung đang sửa và mở lại phiên bản mới.',
};

async function result<T>(call: Promise<{ data?: T; response: Response; error?: Schema['BlogError'] }>): Promise<NonNullable<T>> {
  const { data, error, response } = await call;
  if (data == null || !response.ok) {
    const message = messages[error?.error?.code ?? ''] ?? ({
      400: 'Kiểm tra lại dữ liệu. Bài đăng cần có tiêu đề và nội dung.',
      401: 'Phiên đăng nhập đã hết hạn.',
      403: 'Bạn không có quyền thực hiện thao tác này.',
      404: 'Không tìm thấy nội dung này.',
      413: 'Ảnh bìa vượt quá 5 MB.',
    } as Record<number, string>)[response.status];
    throw new ApiError(message ?? 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.', response.status);
  }
  return data;
}

export function blogError(error: unknown) {
  return error instanceof ApiError ? error.message : 'Không thể kết nối. Vui lòng thử lại.';
}

export const blog = {
  posts: (page: number, pageSize: number, category?: string) =>
    result(apiClient.GET('/blog/posts', { params: { query: { page, pageSize, category } } })),
  categories: () => result(apiClient.GET('/blog/categories')),
  article: (slug: string) => result(apiClient.GET('/blog/posts/{slug}', { params: { path: { slug } } })),
  adminPosts: (page: number, status?: Status) =>
    result(apiClient.GET('/admin/blog/posts', { headers, params: { query: { page, pageSize: 10, status } } })),
  draft: (id: string) => result(apiClient.GET('/admin/blog/posts/{id}', { headers, params: { path: { id } } })),
  save: (body: Schema['BlogCreatePost'], draft?: Draft) => draft
    ? result(apiClient.PATCH('/admin/blog/posts/{id}', {
        headers, params: { path: { id: draft.id } }, body: { ...body, version: draft.version },
      }))
    : result(apiClient.POST('/admin/blog/posts', { headers, body })),
  changeStatus: ({ id, version, status }: AdminPost) => result(apiClient.POST(
    status === 'PUBLISHED' ? '/admin/blog/posts/{id}/hide' : '/admin/blog/posts/{id}/publish',
    { headers, params: { path: { id } }, body: { version } },
  )),
  adminCategories: () => result(apiClient.GET('/admin/blog/categories', { headers })),
  saveCategory: (name: string, category?: Category) => category
    ? result(apiClient.PATCH('/admin/blog/categories/{id}', {
        headers, params: { path: { id: category.id } }, body: { name, version: category.version },
      }))
    : result(apiClient.POST('/admin/blog/categories', { headers, body: { name } })),
  upload: (file: File) => result(apiClient.POST('/admin/blog/media', {
    headers, body: { file: file.name },
    bodySerializer() {
      const form = new FormData();
      form.set('file', file);
      return form;
    },
  })),
};
