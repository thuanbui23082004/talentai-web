export const adminActiveUsersMessages = {
  AdminActiveUsers: {
    title: 'Người dùng đang hoạt động (CCU)',
    tooltipLabel: 'Giải thích cách tính người dùng đang hoạt động',
    tooltipText:
      'Số người dùng/IP có phát sinh thao tác trong khoảng thời gian đã chọn (bao gồm Web & Mobile, cập nhật mỗi 15 giây).',
    windowGroupLabel: 'Chọn khoảng thời gian thống kê CCU',
    windows: {
      '1m': '1 phút',
      '5m': '5 phút',
      '15m': '15 phút',
    },
    refresh: 'Làm mới',
    refreshAria: 'Làm mới số liệu người dùng hoạt động',
    disabledBadge: 'Theo dõi CCU đang tạm tắt',
    liveBadge: 'Đang theo dõi trực tiếp',
    totalLabel: 'Đang hoạt động',
    totalHint: 'Tổng người dùng & khách ({window})',
    authenticatedLabel: 'Đã đăng nhập',
    authenticatedHint: 'Tài khoản đã xác thực',
    guestsLabel: 'Khách',
    guestsHint: 'IP vãng lai riêng biệt',
    inFlightLabel: 'Request đang xử lý',
    inFlightHint: 'Tải tức thời trên API Gateway',
    updatedAt: 'Cập nhật lúc {time}',
    rateLimitedNotice:
      'Đang tạm dừng tự động cập nhật do giới hạn tần suất (thử lại sau {seconds} giây).',
    degradedNotice:
      'Redis tạm gián đoạn — đang hiển thị số liệu gần nhất. Hệ thống sẽ tự động kiểm tra lại.',
    unavailableTitle: 'Không thể tải số liệu người dùng hoạt động lúc này.',
    unavailableHint: 'Redis hoặc API Gateway đang tạm gián đoạn. Các số liệu khác vẫn hoạt động bình thường.',
    retry: 'Thử lại',
    loading: 'Đang tải số liệu người dùng hoạt động',
  },
};
