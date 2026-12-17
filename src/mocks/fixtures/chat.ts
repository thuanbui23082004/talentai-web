import type { components } from "@/lib/api/generated/schema";
import example from "../../../contracts/examples/chat.json";
import invitation from "../../../contracts/examples/chat-interview.json";
import { message } from "@/lib/api/chat-schemas";
import { mockApplications } from "./applications";
import { mockJobs } from "./recruiter-jobs";

type Conversation = components["schemas"]["ConversationResponse"];
type Message = components["schemas"]["ChatMessageResponse"];

const exchanges = [
    ["Chào bạn, bên mình đã nhận được hồ sơ ứng tuyển của bạn.", "Em cảm ơn anh chị đã liên hệ ạ."],
    ["Bạn có thể chia sẻ thêm về dự án gần nhất không?", "Em phụ trách phát triển hệ thống quản lý đơn hàng và tích hợp thanh toán."],
    ["Bạn làm việc trong nhóm bao nhiêu người?", "Nhóm em có 6 thành viên, gồm cả thiết kế và kiểm thử."],
    ["Mình muốn mời bạn tham gia vòng trao đổi chuyên môn vào sáng thứ Hai. Bạn có thể sắp xếp lúc 9 giờ không?", "Dạ được ạ. Em cần chuẩn bị gì cho buổi phỏng vấn không ạ?"],
    ["Bạn chuẩn bị phần giới thiệu ngắn về một dự án bạn tâm đắc nhé. Mình vừa gửi lịch qua email.", example.lastMessage.preview],
];

export function chatFixtures() {
    return [0, 2, 3, 4, 5].map(index => {
        const app = mockApplications[index];
        const job = mockJobs.find(job => job.id === app.jobId)!;
        const conversation: Conversation = {
            ...example, id: `chat-${index + 1}`, applicationId: app.id, candidateId: app.candidate.id, jobId: job.id,
            status: "ACTIVE",
            contexts: [{ applicationId: app.id, jobId: job.id, jobTitle: job.title }],
            snapshot: { candidateName: app.candidate.fullName, companyName: job.company.name, jobTitle: job.title },
        };
        const messages: Message[] = Array.from({ length: index === 0 ? 36 : index * 2 }, (_, i) => ({
            id: `${conversation.id}-${String(i + 1).padStart(3, "0")}`,
            conversationId: conversation.id, clientMessageId: `fixture-${i}`,
            senderId: i % 2 ? app.candidate.id : conversation.recruiterId, type: "text",
            content: exchanges[Math.floor(i / 2) % exchanges.length][i % 2],
            createdAt: new Date(Date.parse(example.createdAt) + i * 60_000).toISOString(),
        }));
        messages[messages.length - 1].content = [example.lastMessage.preview, "", "Em có thể bắt đầu làm việc từ tháng tới ạ.", "Cảm ơn anh chị đã phản hồi.", "Em vừa gửi portfolio qua email ạ.", "Em xin rút hồ sơ."][index];
        if (conversation.id === invitation.conversationId) messages.push(message.parse(invitation));
        const read = new Map([[app.candidate.id, messages.length], [conversation.recruiterId, index === 0 || index === 2 ? messages.length - 1 : messages.length]]);
        return { conversation, messages, read };
    });
}
