export const adminCompanyMessages = { AdminCompanies: {
  ownerColumn: 'Chủ tài khoản', ownerId: 'Mã tài khoản', viewAccount: 'Xem tài khoản', viewOwner: 'Xem tài khoản chủ sở hữu của {name}',
  title: 'Quản lý doanh nghiệp', detail: 'Chi tiết doanh nghiệp', subtitle: 'Kiểm tra hồ sơ xác minh và quản lý hoạt động doanh nghiệp.', search: 'Tìm kiếm doanh nghiệp', searchPlaceholder: 'Tìm theo tên công ty hoặc mã số thuế', status: 'Trạng thái xác minh', allStatuses: 'Tất cả trạng thái', clear: 'Xóa bộ lọc', name: 'Tên doanh nghiệp', taxCode: 'Mã số thuế', city: 'Địa điểm', created: 'Ngày tạo', actions: 'Thao tác', view: 'Xem chi tiết', total: 'Tổng số doanh nghiệp', count: '{count} doanh nghiệp', previous: 'Trang trước', next: 'Trang sau', page: 'Trang {page} / {pages}',
  unverified: 'Chưa gửi hồ sơ', pending: 'Chờ xác minh', verified: 'Đã xác minh', rejected: 'Đã từ chối', suspended: 'Đang đình chỉ',
  loading: 'Đang tải doanh nghiệp', failed: 'Không thể tải dữ liệu doanh nghiệp. Vui lòng thử lại.', notFound: 'Không tìm thấy doanh nghiệp này.', empty: 'Không tìm thấy doanh nghiệp phù hợp.', noCompanies: 'Chưa có doanh nghiệp.', emptyHint: 'Thử thay đổi từ khóa hoặc xóa bộ lọc.', retry: 'Thử lại', back: 'Về danh sách doanh nghiệp', noValue: 'Chưa có thông tin',
  information: 'Thông tin doanh nghiệp', address: 'Địa chỉ', size: 'Quy mô', email: 'Email liên hệ', phone: 'Điện thoại liên hệ', website: 'Website', description: 'Giới thiệu doanh nghiệp', industries: 'Lĩnh vực', owner: 'Chủ tài khoản doanh nghiệp', ownerName: 'Họ và tên', ownerEmail: 'Email tài khoản', jobCount: 'Tin tuyển dụng', verifiedAt: 'Ngày xác minh', rejectionReason: 'Lý do từ chối',
  documents: 'Giấy tờ xác minh', noDocuments: 'Chưa có giấy tờ xác minh.', noDocumentId: 'Giấy tờ này chưa có thông tin truy cập.', viewDocument: 'Xem giấy tờ', documentPreview: 'Nội dung giấy tờ xác minh', download: 'Tải giấy tờ', closeDocument: 'Đóng giấy tờ', documentFailed: 'Không thể mở giấy tờ. Vui lòng thử lại.',
  verify: 'Duyệt xác minh', reject: 'Từ chối xác minh', suspend: 'Đình chỉ doanh nghiệp', restore: 'Khôi phục doanh nghiệp',
  verifyHint: 'Kiểm tra thông tin và giấy tờ trước khi duyệt xác minh.', rejectHint: 'Nhập rõ thông tin cần bổ sung hoặc lý do từ chối.', suspendHint: 'Các tin đang tuyển của doanh nghiệp sẽ bị ẩn.', restoreHint: 'Gỡ đình chỉ và khôi phục trạng thái trước đó. Các tin đã ẩn vẫn giữ nguyên trạng thái.',
  note: 'Ghi chú / lý do xử lý', notePlaceholder: 'Nhập nội dung xét duyệt hoặc lý do xử lý', reasonRequired: 'Vui lòng nhập ghi chú hoặc lý do.', reasonLength: 'Nội dung không được vượt quá 1.000 ký tự.', continue: 'Tiếp tục', cancel: 'Hủy', edit: 'Sửa nội dung', confirmTitle: 'Xác nhận xử lý doanh nghiệp', confirmHint: 'Kiểm tra doanh nghiệp, thao tác và nội dung trước khi xác nhận.', confirm: 'Xác nhận', saving: 'Đang xử lý…', updateFailed: 'Không thể cập nhật doanh nghiệp. Nội dung đã nhập được giữ lại.', invalidState: 'Hồ sơ hoặc trạng thái doanh nghiệp đã thay đổi. Vui lòng tải lại thông tin.', forbidden: 'Bạn không có quyền thực hiện thao tác này.',
  success: 'Đã cập nhật trạng thái doanh nghiệp.', history: 'Lịch sử xét duyệt', noHistory: 'Chưa có lịch sử xét duyệt.', actor: 'Người thực hiện', otherAction: 'Xử lý hồ sơ doanh nghiệp',
} };

export const documentTypeNames: Record<string, string> = {
  BUSINESS_REGISTRATION: 'Giấy chứng nhận đăng ký doanh nghiệp',
  TAX_REGISTRATION: 'Giấy chứng nhận đăng ký thuế',
  OPERATION_LICENSE: 'Giấy phép hoạt động',
  REPRESENTATIVE_ID: 'Giấy tờ của người đại diện',
  OTHER: 'Tài liệu pháp lý khác',
};
