import { ApiError } from '@/lib/api';
import type { AdminOrder, AdminRefund } from '@/features/admin/schemas/orders';

export const orderLabels = { CREATED: 'Mới tạo', PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', CANCELLED: 'Đã hủy', FAILED: 'Thất bại', EXPIRED: 'Hết hạn', REFUND_PENDING: 'Chờ hoàn tiền', REFUNDED: 'Đã hoàn tiền' };
export const refundLabels = { PENDING: 'Đang chờ xử lý', COMPLETED: 'Đã hoàn tất', MANUAL_REQUIRED: 'Cần hoàn thủ công', FAILED: 'Thất bại' };
export const transactionLabels = { SUCCESS: 'Thành công', FAILED: 'Thất bại', PENDING: 'Đang chờ', REFUNDED: 'Đã hoàn tiền' };
export const refundSourceLabels = { ADMIN_API: 'Quản trị viên', SAGA_COMPENSATION: 'Bù trừ kích hoạt dịch vụ' };
export function canCancelOrder(order: AdminOrder) { return ['CREATED', 'PENDING'].includes(order.status); }
export function canRequestRefund(order: AdminOrder, refunds: AdminRefund[]) {
  return ['PAID', 'REFUND_PENDING'].includes(order.status) && order.amount > 0 &&
    !refunds.some(item => ['PENDING', 'MANUAL_REQUIRED', 'COMPLETED'].includes(item.status));
}
export function orderError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409) return 'Trạng thái đơn đã thay đổi hoặc đang có thao tác xử lý. Tải lại dữ liệu trước khi thao tác tiếp.';
    if (error.status === 422) return 'Thông tin không hợp lệ. Chỉ hỗ trợ hoàn toàn bộ giá trị đơn; vui lòng kiểm tra các trường đã nhập.';
    if (error.status === 403) return 'Bạn không có quyền hoặc phiên thao tác không hợp lệ. Vui lòng tải lại trang.';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.status === 404) return 'Không tìm thấy đơn hàng. Vui lòng tải lại danh sách.';
    if (error.status === 429) return 'Bạn thao tác quá nhanh. Vui lòng đợi trước khi thử lại.';
  }
  return 'Chưa xác nhận được kết quả. Hãy tải lại đơn hàng và lịch sử hoàn tiền trước khi thao tác tiếp; không gửi lại ngay.';
}
