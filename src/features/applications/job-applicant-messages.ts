import type { components } from "@/lib/api/generated/schema";
import { ApiError } from '@/lib/api/errors';

export function jobApplicantStatusError(error: unknown) {
    if (error instanceof ApiError) {
        if (error.code === 'STALE_VERSION') return 'Hồ sơ đã có phiên bản mới. Dữ liệu vừa được làm mới; hãy kiểm tra trạng thái trước khi thao tác lại.';
        if (error.status === 409) return 'Trạng thái hiện tại không cho phép chuyển sang bước này. Hãy kiểm tra lại hồ sơ.';
        if (error.status === 403) return 'Bạn không có quyền cập nhật hồ sơ này.';
        if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    }
    return 'Chưa xác nhận được cập nhật. Hãy làm mới và kiểm tra trạng thái trước khi thử lại.';
}

export const statusMessages: Partial<Record<components["schemas"]["JobApplicantStatus"], string>> = {
    reviewing: "Cảm ơn bạn đã ứng tuyển. Chúng tôi đang xem xét hồ sơ của bạn và sẽ liên hệ khi có kết quả.",
    shortlisted: "Hồ sơ của bạn đã vượt qua vòng sơ tuyển. Chúng tôi sẽ liên hệ để trao đổi về bước tiếp theo.",
    offered: "Chúng tôi rất vui được gửi đến bạn đề nghị làm việc. Vui lòng liên hệ với chúng tôi nếu bạn cần trao đổi thêm.",
    hired: "Chúc mừng bạn đã trúng tuyển! Chúng tôi sẽ liên hệ với bạn để hướng dẫn các bước nhận việc.",
};

const REJECTION_REASONS = [
    [
        "Chưa phù hợp với vị trí này",
        "Sau khi xem xét hồ sơ, chúng tôi nhận thấy thế mạnh của bạn chưa thật sự phù hợp với yêu cầu hiện tại của vị trí này. Chúng tôi rất tiếc chưa thể mời bạn đi tiếp trong đợt tuyển dụng lần này. Hy vọng sẽ có dịp gặp lại bạn ở một vị trí mà bạn có thể phát huy tốt hơn những thế mạnh của mình.",
    ],
    [
        "Kinh nghiệm",
        "Vị trí này đòi hỏi kinh nghiệm trực tiếp đảm nhiệm các công việc tương tự. Hồ sơ của bạn chưa thể hiện rõ kinh nghiệm này, nên chúng tôi rất tiếc chưa thể mời bạn đi tiếp.",
    ],
    [
        "Kỹ năng chuyên môn",
        "Ở đợt tuyển dụng này, chúng tôi ưu tiên những ứng viên đã áp dụng các kỹ năng chuyên môn của vị trí vào dự án thực tế. Hồ sơ của bạn chưa thể hiện rõ phần kinh nghiệm này, nên chúng tôi rất tiếc chưa thể mời bạn đi tiếp.",
    ],
    [
        "Mức lương",
        "Mức lương bạn mong muốn hiện cao hơn ngân sách chúng tôi có thể đề xuất cho vị trí này. Vì chưa thể đáp ứng kỳ vọng của bạn, chúng tôi rất tiếc phải dừng quy trình tuyển dụng tại đây.",
    ],
    [
        "Thời điểm nhận việc",
        "Chúng tôi cần người bắt đầu công việc sớm hơn thời điểm bạn có thể nhận việc. Vì vậy, chúng tôi rất tiếc chưa thể tiếp tục với hồ sơ của bạn và hy vọng sẽ có dịp hợp tác vào thời điểm thuận tiện hơn.",
    ],
    [
        "Lịch làm việc",
        "Khung giờ làm việc của vị trí này chưa phù hợp với thời gian bạn có thể sắp xếp. Do chưa thể điều chỉnh lịch làm việc, chúng tôi rất tiếc chưa thể tiếp tục quy trình tuyển dụng với bạn.",
    ],
    [
        "Hình thức làm việc",
        "Hình thức làm việc mà bạn mong muốn hiện chưa phù hợp với cách nhóm tổ chức công việc. Chúng tôi rất tiếc chưa thể đáp ứng nguyện vọng này và xin phép dừng quy trình tuyển dụng tại đây.",
    ],
    [
        "Đã tuyển đủ",
        "Chúng tôi đã tuyển đủ nhân sự cho vị trí này và xin phép khép lại quá trình xét tuyển hồ sơ của bạn. Rất mong bạn tiếp tục theo dõi những cơ hội phù hợp trong các đợt tuyển dụng tới.",
    ],
    [
        "Đã chọn ứng viên khác",
        "Sau khi cân nhắc các hồ sơ, chúng tôi đã quyết định lựa chọn một ứng viên khác có kinh nghiệm sát hơn với công việc mà nhóm đang cần. Chúng tôi trân trọng sự quan tâm của bạn và hy vọng sẽ có dịp gặp lại bạn ở một vị trí khác.",
    ],
    [
        "Tạm dừng tuyển dụng",
        "Do thay đổi kế hoạch nhân sự, chúng tôi tạm dừng tuyển dụng vị trí này và chưa thể tiếp tục xét hồ sơ của bạn. Chúng tôi rất tiếc vì sự thay đổi này có thể ảnh hưởng đến kế hoạch tìm việc của bạn.",
    ],
] as const;

export function getRejectionTemplates(jobTitle?: string) {
    const position = jobTitle?.trim() || "này";
    return REJECTION_REASONS.map(([label, reason]) => ({
        label,
        message: `Cảm ơn bạn đã dành thời gian tìm hiểu và ứng tuyển vào vị trí ${position}.\n\n${reason}\n\nChúc bạn sớm tìm được công việc phù hợp với mong muốn và định hướng của mình.`,
    }));
}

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
