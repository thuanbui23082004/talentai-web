export const candidateDashboardMessages = {
  savedJobs: 'Việc làm đã lưu',
  viewSavedJobs: 'Xem danh sách',
  viewSavedJobsLabel: 'Xem việc làm đã lưu',
} as const;

export const recruiterAnalysisMessages = { RecruiterAI: {
  heading: 'Sàng lọc & xếp hạng ứng viên', open: 'Sàng lọc AI', close: 'Thu gọn',
  run: 'Chạy sàng lọc', running: 'Đang sàng lọc…', rerun: 'Sàng lọc hồ sơ chưa có điểm',
  ranking: 'Xếp hạng ứng viên', recommended: 'Ứng viên đề xuất', allApplications: 'Tất cả hồ sơ',
  empty: 'Chưa có hồ sơ ứng tuyển phù hợp.', noRecommended: 'Chưa có ứng viên được đề xuất.',
  loading: 'Đang tải kết quả…', retry: 'Thử lại', refresh: 'Làm mới kết quả',
  rank: 'Thứ hạng', candidate: 'Ứng viên', result: 'Kết quả đối sánh', score: '{score}/100',
  noScore: 'Chưa có điểm', noMatching: 'Chưa có kết quả đối sánh.', noCv: 'Hồ sơ chưa có CV để đối sánh.',
  viewProfile: 'Xem hồ sơ', viewProfileFor: 'Xem hồ sơ ứng viên {name}', detail: 'Xem kỹ năng khớp/thiếu', hideDetail: 'Thu gọn kết quả',
  matchHeading: 'Đối sánh CV với JD', match: 'Chạy đối sánh', matchAgain: 'Đối sánh lại', matching: 'Đang đối sánh…',
  matched: 'Kỹ năng phù hợp', missing: 'Kỹ năng còn thiếu', noMatched: 'Chưa có kỹ năng phù hợp được ghi nhận.', noMissing: 'Không có kỹ năng thiếu được ghi nhận.',
  must_have: 'Bắt buộc', nice_to_have: 'Ưu tiên', explanation: 'Giải thích đánh giá', skillScore: 'Kỹ năng', experienceScore: 'Kinh nghiệm', educationScore: 'Học vấn',
  disclaimer: 'Kết quả AI chỉ mang tính tham khảo. Nhà tuyển dụng là người quyết định.',
  search: 'Tìm theo tên, kỹ năng hoặc chức danh', searchPlaceholder: 'Tìm ứng viên…', privateSearch: 'Vui lòng tìm theo tên, kỹ năng hoặc chức danh; không nhập email hay số điện thoại.',
  education: 'Trình độ học vấn', allEducation: 'Tất cả trình độ', experience: 'Kinh nghiệm', allExperience: 'Tất cả kinh nghiệm', years: 'Từ {count} năm',
  clear: 'Xóa bộ lọc', total: '{count, number} hồ sơ', previous: 'Trước', next: 'Sau', page: 'Trang {page}/{total}',
  phases: { queued: 'Đang chờ xử lý', parsing: 'Đang đọc hồ sơ', analyzing: 'Đang đối sánh và tính điểm', completed: 'Đã hoàn tất', failed: 'Phân tích thất bại' },
  completeSummary: 'Đã xử lý {processed} hồ sơ; {failed} hồ sơ không xử lý được.',
  completedMatch: 'Đã cập nhật kết quả đối sánh.', noExplanation: 'Chưa có giải thích đánh giá.',
  progressError: 'Không thể cập nhật tiến độ. Bạn có thể thử lại để tiếp tục theo dõi tác vụ.',
  errors: { request: 'Không thể tải hoặc xử lý dữ liệu. Vui lòng thử lại.', cvUnreadable: 'Không đọc được CV. Vui lòng kiểm tra lại hồ sơ ứng viên.', cvTooLarge: 'CV vượt quá dung lượng cho phép.', jdInsufficient: 'JD chưa đủ thông tin để đối sánh. Vui lòng bổ sung mô tả và yêu cầu công việc.', analysisFailed: 'Phân tích chưa thành công. Bạn có thể chạy lại.', unavailable: 'Dịch vụ AI đang bận. Vui lòng thử lại sau.', rateLimited: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng chờ rồi thử lại.', session: 'Phiên làm việc không còn hợp lệ. Vui lòng tải lại trang.', forbidden: 'Bạn không có quyền xem hoặc phân tích hồ sơ này.', notFound: 'Không tìm thấy tin, hồ sơ hoặc tác vụ phân tích.', locked: 'Tài khoản đang bị khóa.' },
} };
