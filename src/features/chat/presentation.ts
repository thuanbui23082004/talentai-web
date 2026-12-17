import { ApiError } from "@/lib/api/errors";
import type { Conversation, Viewer } from "./types";

export function partner(c: Conversation, viewer: Viewer) {
    const { candidateName, candidateAvatar, companyName, companyLogo } = c.snapshot;
    return viewer.role === "candidate" ? { name: companyName, src: companyLogo ?? undefined }
        : { name: candidateName, src: candidateAvatar ?? undefined };
}

export function lockedReason(c: Conversation, viewer: Viewer) {
    if (c.status === "CLOSED") return "Hội thoại đã đóng. Bạn chỉ có thể xem lại tin nhắn.";
    if (c.blockedByCandidate) return "Hội thoại đã bị chặn. Bạn không thể gửi tin nhắn.";
    if (viewer.role === "recruiter" && c.status === "PENDING_REPLY" && !c.pendingReplyRemaining)
        return "Đã gửi 3 tin nhắn. Hãy chờ ứng viên trả lời để tiếp tục.";
}

export function sendError(error: unknown) {
    if (error instanceof ApiError) {
        switch (error.code) {
            case "CHAT_AWAITING_CANDIDATE_REPLY": return "Hãy chờ ứng viên trả lời để gửi thêm tin.";
            case "CHAT_RATE_LIMITED":
            case "RATE_LIMITED": return "Bạn gửi quá nhanh. Vui lòng đợi một lát.";
            case "CHAT_BLOCKED": return "Hội thoại đã bị chặn.";
            case "APPLICATION_CLOSED":
            case "CONVERSATION_CLOSED": return "Hồ sơ đã đóng, không thể gửi tin nhắn.";
            case "CHAT_FORBIDDEN":
            case "FORBIDDEN": return "Bạn không có quyền gửi tin nhắn cho hồ sơ này.";
            case "NOT_FOUND": return "Không tìm thấy hồ sơ hoặc hội thoại.";
            case "VALIDATION_FAILED":
            case "MESSAGE_TOO_LONG": return "Kiểm tra lại nội dung tin nhắn, tối đa 2.000 ký tự.";
        }
    }
    return "Chưa gửi được tin nhắn. Vui lòng thử lại.";
}
