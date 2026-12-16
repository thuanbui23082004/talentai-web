import type { InterviewUpdate, Message } from "./types";

export function interviewEventLabel(event: InterviewUpdate) {
    switch (event.eventType) {
        case "interview.invited": return "Lời mời phỏng vấn";
        case "interview.rescheduled": return "Đã cập nhật lịch phỏng vấn";
        case "interview.cancelled": return "Đã hủy lịch phỏng vấn";
        case "interview.responded": return event.status === "accepted"
            ? "Ứng viên đã xác nhận lịch phỏng vấn" : "Ứng viên đã từ chối lịch phỏng vấn";
    }
}

// Keep the card beside the invitation, even when the response arrives on another page.
// If that invitation hasn't loaded yet, the latest event also contains the full schedule.
export function interviewCards(messages: Message[]) {
    const latest = new Map<string, InterviewUpdate>();
    const invitations = new Map<string, InterviewUpdate>();
    for (const message of messages) {
        const event = message.interview;
        if (message.type !== "system" || !event) continue;
        const id = event.interviewId;
        if ((latest.get(id)?.version ?? -1) < event.version) latest.set(id, event);
        if (event.eventType === "interview.invited" || event.eventType === "interview.rescheduled") {
            if ((invitations.get(id)?.version ?? -1) < event.version) invitations.set(id, event);
        }
    }
    const cards = new Map<InterviewUpdate, InterviewUpdate>();
    for (const [id, current] of latest) {
        const invite = invitations.get(id);
        cards.set(invite?.invitationRevision === current.invitationRevision ? invite : current, current);
    }
    return cards;
}
