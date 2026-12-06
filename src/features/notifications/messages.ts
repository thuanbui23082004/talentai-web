export const NOTIFICATION_MESSAGES = {
    newDescription: "Mở chuông thông báo để xem chi tiết.",
    countUnavailable: "Chưa tải được số thông báo chưa đọc.",
    noUnread: "Không có thông báo chưa đọc.",
    unreadCount: (count: number) => `Bạn có ${count} thông báo chưa đọc.`,
} as const;
