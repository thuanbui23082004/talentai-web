import type { Notification } from './types';

export function chatDestination(item: Notification, role: "candidate" | "recruiter") {
    const id = item.data?.conversationId;
    return `/${role}/messages` + (typeof id === "string" && /^[\w-]{1,64}$/.test(id) ? `?id=${id}` : "");
}

export function interviewDestination(item: Notification, role: "candidate" | "recruiter") {
    const id = item.data?.interviewId;
    return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? `/${role}/interviews/${id}` : `/${role}/interviews`;
}

export function recruiterApplicationDestination(item: Notification) {
    if (item.type !== "recruiter_new_application" && item.type !== "application_withdrawn") return null;
    const id = item.data?.applicationId;
    return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
        ? `/recruiter/candidates/${id}`
        : null;
}

export function candidateNotificationDestination(item: Notification) {
    if (item.type === "chat_message") return chatDestination(item, "candidate");
    if (item.type.startsWith('interview_')) return interviewDestination(item, "candidate");
    return `/candidate/notifications?notification=${item.id}#notification-${item.id}`;
}
