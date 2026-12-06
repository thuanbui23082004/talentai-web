import type { components } from "@/lib/api/generated/schema";

export const JOB_PIPELINE_COPY = {
    heading: 'Bảng theo dõi ứng viên',
    description: 'Theo dõi hồ sơ ứng viên qua từng giai đoạn tuyển dụng.',
    total: 'Tổng hồ sơ',
    search: 'Tìm ứng viên theo tên hoặc email',
    searchPlaceholder: 'Tìm ứng viên theo tên hoặc email...',
    board: 'Quy trình tuyển dụng',
    stages: '8 giai đoạn',
    dragHint: 'Kéo thả thẻ hoặc dùng menu chuyển trạng thái. Cuộn ngang để xem các giai đoạn tiếp theo.',
    refresh: 'Làm mới',
    empty: 'Chưa có hồ sơ',
    emptyHint: 'Hồ sơ ở giai đoạn này sẽ hiển thị tại đây.',
    noResults: 'Không có kết quả',
    noResultsHint: 'Thử tìm bằng tên hoặc email khác.',
};

export const JOB_APPLICANT_STATUS_LABELS: Record<
    components["schemas"]["JobApplicantStatus"],
    string
> = {
    submitted: "Đã nộp",
    reviewing: "Đang xem xét",
    shortlisted: "Ứng viên phù hợp",
    interview_scheduled: "Đã lên lịch phỏng vấn",
    offered: "Đã gửi đề nghị",
    rejected: "Đã từ chối",
    withdrawn: "Đã rút hồ sơ",
    hired: "Đã tuyển dụng",
};
export const JOB_EMPLOYMENT_LABELS: Record<string, string> = {
    INTERN: "Thực tập",
    INTERNSHIP: "Thực tập",
    FULL_TIME: "Toàn thời gian",
    PART_TIME: "Bán thời gian",
    CONTRACT: "Hợp đồng",
    FREELANCE: "Tự do",
    internship: "Thực tập",
    full_time: "Toàn thời gian",
    part_time: "Bán thời gian",
    contract: "Hợp đồng",
    freelance: "Tự do",
};
