import { getServerEnv } from '@/lib/env';
import type { components } from '@/lib/api/generated/schema';
import { hasValidCsrf, isTrustedOrigin } from '@/server/bff/auth/cookies';
import { readRequestIdentity } from '@/server/bff/auth/session';
import { ADMIN_MOCK_COOKIE, getRecruiterMockStore } from '@/server/bff/recruiter/mock-store';
import { apiError } from '@/server/bff/responses';

export function adminIntegration(): components['schemas']['AdminIntegration'] {
  const env = getServerEnv();
  const admin = (env.ADMIN_DATA_MODE ?? env.DATA_MODE) === 'real';
  const blog = (env.BLOG_DATA_MODE ?? env.ADMIN_DATA_MODE ?? env.DATA_MODE) === 'real';
  const company = (env.COMPANY_DATA_MODE ?? env.DATA_MODE) === 'real';
  const catalog = (env.ADMIN_CATALOG_DATA_MODE ?? env.DATA_MODE) === 'real';
  const state = (real: boolean) => real ? 'real' as const : 'mock' as const;
  const demo = 'Dữ liệu minh họa; thao tác ở màn hình này chưa lưu vào backend.';
  return {
    orders: state(admin),
    areas: [
      { area: 'blog', state: state(blog), message: blog ? 'Bài viết và chuyên mục cẩm nang nghề nghiệp.' : demo },
      { area: 'dashboard', state: state(company), message: company ? 'Số liệu thật từ API Admin người dùng, doanh nghiệp, tin, báo cáo và doanh thu. Các chỉ số chưa có API hiển thị —.' : demo },
      { area: 'companies', state: state(company), message: company ? 'Hồ sơ doanh nghiệp thật. Xác minh giữ luồng hiện có; đình chỉ/khôi phục khả dụng khi Backend trả trạng thái hoạt động.' : demo },
      { area: 'reports', state: state(company), message: company ? 'Báo cáo vi phạm thật. Cập nhật trạng thái và ghi chú không tự động khóa người dùng hoặc tin tuyển dụng.' : demo },
      { area: 'catalog', state: state(catalog), message: catalog ? 'Ngành nghề, vị trí, kỹ năng và địa điểm Company dùng API thật. Địa điểm có thêm/sửa/xóa và kiểm tra doanh nghiệp liên kết.' : demo },
      { area: 'activity-logs', state: state(company), message: company ? 'Nhật ký thao tác admin thật từ company-service; chưa bao gồm nhật ký của tất cả dịch vụ.' : demo },
      { area: 'payments', state: state(admin), message: admin ? 'Đơn hàng, lịch sử giao dịch và hoàn tiền dùng API thật. Hủy đơn chờ thanh toán; hoàn toàn phần và xác nhận hoàn thủ công theo trạng thái backend.' : demo },
      { area: 'users', state: state(admin), message: admin ? 'Người dùng và lịch sử xử lý qua API thật. Đã hỗ trợ khóa/mở khóa và đổi vai trò; không dùng dữ liệu minh họa khi dịch vụ lỗi.' : demo },
      { area: 'jobs', state: state(admin), message: admin ? 'Tin và lịch sử kiểm duyệt qua API Admin thật. Khóa/ẩn dùng trạng thái HIDDEN; xóa mềm giữ bằng chứng. Mở ẩn đưa tin về Tạm dừng; không tự đăng lại công khai.' : demo },
      { area: 'monitoring', state: state(admin), message: admin ? 'Health/readiness Gateway, nhật ký hệ thống và cảnh báo hoạt động bất thường dùng dữ liệu thật từ API Gateway (Elasticsearch). Chưa có health từng microservice qua Gateway.' : demo },
      { area: 'statistics', state: state(company), message: company ? 'Snapshot tài khoản, doanh nghiệp, tin, tài chính và metrics Gateway dùng dữ liệu thật; biểu đồ doanh nghiệp theo thời gian có giới hạn dung lượng. Thống kê ứng tuyển/tuyển dụng toàn hệ thống vẫn đang chờ API Admin.' : demo },
    ],
    catalog: ['industries', 'positions', 'skills', 'locations'].map(type => ({
      type: type as components['schemas']['CatalogType'],
      writable: true,
      status: !catalog || type === 'positions',
      description: !catalog || type !== 'skills' && type !== 'locations',
      message: !catalog ? demo : type === 'locations' ? 'Địa điểm Company hỗ trợ thêm/sửa/xóa tên và vùng; xem chi tiết để kiểm tra số doanh nghiệp liên kết. Cây địa giới Jobs chỉ đọc và dùng bộ ID riêng. Không có bật/tắt địa điểm.'
        : type === 'industries' ? 'Backend hỗ trợ tên và mô tả, chưa hỗ trợ bật/tắt ngành. Số sử dụng là số doanh nghiệp liên kết.'
        : type === 'skills' ? 'Backend hỗ trợ tên kỹ năng, chưa hỗ trợ bí danh hoặc bật/tắt.' : 'Vị trí hỗ trợ tên, mô tả, ngành cha và trạng thái bật/tắt.',
    })),
  };
}

export async function requireAdmin(request: Request): Promise<Response | null> {
  if (request.method !== 'GET' && (!isTrustedOrigin(request) || !hasValidCsrf(request)))
    return apiError(403, 'CSRF_TOKEN_INVALID', 'Phiên thao tác không hợp lệ.');
  try {
    const identity = await readRequestIdentity(request);
    if (!identity) return apiError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    if (identity.user.role !== 'admin') return apiError(403, 'FORBIDDEN', 'Chỉ quản trị viên được truy cập.');
    return null;
  } catch { return apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể kiểm tra phiên đăng nhập.'); }
}

export async function handleAdminIntegration(request: Request) {
  if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
  const env = getServerEnv();
  // Preserve existing mock-only tests without allowing mock cookies into real admin adapters.
  const mockOnly = env.DATA_MODE === 'mock' && env.ADMIN_DATA_MODE !== 'real' && env.COMPANY_DATA_MODE !== 'real' && env.ADMIN_CATALOG_DATA_MODE !== 'real';
  const cookie = new RegExp(`(?:^|;\\s*)${ADMIN_MOCK_COOKIE}=([^;]+)`).exec(request.headers.get('cookie') ?? '')?.[1];
  const session = mockOnly && cookie ? getRecruiterMockStore().sessions.get(cookie) : undefined;
  if (!(session?.role === 'admin' && (!session.expiresAt || session.expiresAt > Date.now()))) {
    const denied = await requireAdmin(request);
    if (denied) return denied;
  }
  return Response.json(adminIntegration(), { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function handleUnavailableAdmin(request: Request) {
  const denied = await requireAdmin(request);
  return denied ?? apiError(503, 'SERVICE_UNAVAILABLE', 'Chức năng quản trị này chưa có API backend; không sử dụng dữ liệu minh họa.');
}
