import { ApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/generated/schema";
import { sendError } from "./presentation";

export type SelectedApplication = Pick<components["schemas"]["JobApplicant"],
    "id" | "applicantId" | "fullName" | "jobTitle" | "status">;

export function groupRecipients(applications: SelectedApplication[]) {
    const recipients = new Map<string, SelectedApplication[]>();
    for (const item of applications) {
        if (item.status === "withdrawn") continue;
        const group = recipients.get(item.applicantId) ?? [];
        if (!group.some(app => app.id === item.id)) group.push(item);
        recipients.set(item.applicantId, group);
    }
    return recipients;
}

export const templates = [
    { label: "Xác nhận đã nhận hồ sơ", content: "Chào {{candidateName}}, cảm ơn bạn đã ứng tuyển. Chúng tôi đã nhận được hồ sơ của bạn và sẽ phản hồi sau khi xem xét." },
    { label: "Giới thiệu cơ hội mới", content: "Chào {{candidateName}}, chúng tôi đang tuyển một vị trí có thể phù hợp với kinh nghiệm của bạn. Bạn có muốn tìm hiểu thêm về cơ hội này không?" },
    { label: "Hẹn trao đổi", content: "Chào {{candidateName}}, chúng tôi muốn trao đổi thêm với bạn về kinh nghiệm và mong muốn công việc. Bạn có thể cho biết khung giờ thuận tiện trong vài ngày tới không?" },
    { label: "Đề nghị bổ sung hồ sơ", content: "Chào {{candidateName}}, bạn có thể gửi thêm liên kết đến các dự án hoặc sản phẩm tiêu biểu để chúng tôi hiểu rõ hơn về kinh nghiệm của bạn không?" },
    { label: "Thông báo chưa phù hợp", content: "Chào {{candidateName}}, cảm ơn bạn đã dành thời gian ứng tuyển. Rất tiếc, chúng tôi chưa thể tiếp tục với hồ sơ của bạn trong đợt tuyển dụng này. Chúc bạn sớm tìm được công việc phù hợp." },
];

export function deliveryReason(reason?: string | null) {
    switch (reason) {
        case "CHAT_BLOCKED": return "Ứng viên đã chặn doanh nghiệp.";
        case "CHAT_AWAITING_CANDIDATE_REPLY": return "Đã đạt giới hạn tin nhắn trước khi ứng viên trả lời.";
        case "CHAT_RATE_LIMITED": return "Đã đạt giới hạn gửi tin.";
        case "CHAT_FORBIDDEN": return "Không có quyền liên hệ qua hồ sơ này.";
        case "APPLICATION_CLOSED": return "Hồ sơ đã rút.";
        case "CONVERSATION_CLOSED": return "Hội thoại đã đóng.";
        case "APPLICATION_NOT_FOUND": return "Không tìm thấy hồ sơ.";
        case "UPSTREAM_UNAVAILABLE": return "Dịch vụ tạm thời gián đoạn.";
        case "VALIDATION_FAILED":
        case "MESSAGE_TOO_LONG": return "Nội dung không hợp lệ sau khi điền tên ứng viên.";
        default: return "Không thể gửi tin nhắn.";
    }
}

export function bulkError(error: unknown) {
    if (error instanceof ApiError) {
        switch (error.code) {
            case "INVALID_JOB_ATTACHMENT": return "Tin đính kèm không còn hợp lệ. Hãy bỏ chọn hoặc chọn tin đang tuyển khác.";
            case "BULK_REQUEST_IN_PROGRESS": return "Đợt gửi vẫn đang được xử lý. Hãy kiểm tra lại sau giây lát.";
            case "BULK_REQUEST_CONFLICT": return "Mã đợt gửi đã được dùng với nội dung khác. Hãy kiểm tra hộp thư trước khi tạo đợt mới.";
        }
        if (error.status < 500) return sendError(error);
    }
    return "Chưa xác nhận được kết quả. Kiểm tra lại với cùng mã đợt gửi để tránh gửi trùng.";
}
