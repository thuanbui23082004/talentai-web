import type { Notification } from "./types";

// The notification service appends the public part of the status event's note
// to the body. Keep the rest of the message intact, including paragraph breaks.
const feedbackHeader = /\r?\n\r?\nLời nhắn từ nhà tuyển dụng:\r?\n/;

export function notificationContent(item: Pick<Notification, "type" | "body">) {
    const { body, type } = item;
    if (type !== "application_status_changed" || !body) return { body };
    const header = feedbackHeader.exec(body);
    if (!header) return { body };
    return {
        body: body.slice(0, header.index).trimEnd(),
        note: body.slice(header.index + header[0].length).trim() || undefined,
    };
}
