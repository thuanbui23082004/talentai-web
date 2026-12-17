import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotificationDetail } from "@/features/notifications/components/notification-detail";
import { NotificationItem } from "@/features/notifications/components/notification-item";
import { notificationContent } from "@/features/notifications/notification-content";
import type { Notification } from "@/features/notifications/types";

const status = "Hồ sơ ứng tuyển vị trí Java Developer của bạn đã được cập nhật trạng thái: Đang xem xét.";
const header = "\n\nLời nhắn từ nhà tuyển dụng:\n";
const note = "Cảm ơn bạn!\n\nVui lòng xem <b>CV</b>.";
const item: Notification = {
    id: "notification-1",
    type: "application_status_changed",
    title: "Cập nhật trạng thái hồ sơ",
    body: status + header + note,
    createdAt: "2026-12-17T12:00:00Z",
    isRead: false,
};

describe("application status notifications", () => {
    it.each([true, false])("shows a separate feedback preview in the notification row (compact=%s)", compact => {
        const html = renderToStaticMarkup(createElement(NotificationItem, { item, compact }));
        expect(html).toContain(status);
        expect(html).toContain("Nhà tuyển dụng");
        expect(html.match(/Cảm ơn bạn!/g)).toHaveLength(1);
    });

    it("keeps the entire public message in the detail after marking it read and escapes markup", () => {
        const html = renderToStaticMarkup(createElement(NotificationDetail, { item: { ...item, isRead: true } }));
        expect(html).toContain(status);
        expect(html.match(/Lời nhắn từ nhà tuyển dụng/g)).toHaveLength(1);
        expect(html).toContain("Cảm ơn bạn!\n\nVui lòng xem &lt;b&gt;CV&lt;/b&gt;.");
    });

    it("splits only the first header and accepts Windows line endings", () => {
        const body = status + header.replaceAll("\n", "\r\n") + note + header + "Bổ sung";
        expect(notificationContent({ ...item, body })).toEqual({ body: status, note: note + header + "Bổ sung" });
    });

    it.each([status, status + header + "  ", undefined])("omits the feedback panel without a message", body => {
        const html = renderToStaticMarkup(createElement(NotificationDetail, { item: { ...item, body } }));
        expect(html).not.toContain("Lời nhắn từ nhà tuyển dụng");
        expect(html).toContain(body ? status : "Thông báo này không có nội dung bổ sung.");
    });

    it("leaves other types of notifications untouched", () => {
        expect(notificationContent({ ...item, type: "system" })).toEqual({ body: item.body });
    });
});
