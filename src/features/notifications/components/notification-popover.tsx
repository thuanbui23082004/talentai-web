"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { ArrowRight, BellRing, X } from "lucide-react";
import { useNotifications, useUnreadCount } from "../hooks/use-notifications";
import { recruiterApplicationDestination } from "../destination";
import { NotificationList } from "./notification-list";
import { Pagination } from "@/components/ui/pagination";
import { useSession } from "@/features/auth";
import { useNotificationAttention } from "../attention-store";
import { NOTIFICATION_MESSAGES } from "../messages";
import "./notification-bell.css";

export function NotificationPopover({ mobile = false, audience = "candidate" }: { mobile?: boolean; audience?: "candidate" | "recruiter" }) {
    const [open, setOpen] = useState(false);
    const [page, setPage] = useState(1);
    const filters = { page, pageSize: 5 };
    const inbox = useNotifications(filters, open && audience === "recruiter");
    const count = useUnreadCount();
    const unread = count.data ?? 0;
    const { user } = useSession();
    const attentionId = useNotificationAttention(state => state.attention?.userId === user?.id ? state.attention?.notificationId : undefined);
    const countDescription = useId();
    const description = count.isError ? NOTIFICATION_MESSAGES.countUnavailable
        : unread > 0 ? NOTIFICATION_MESSAGES.unreadCount(unread) : NOTIFICATION_MESSAGES.noUnread;
    return <Popover.Root open={open} onOpenChange={next => {
        setOpen(next);
        if (!next) setPage(1);
        if (next) void count.refetch();
    }}>
        <span id={countDescription} className="sr-only">{description}</span>
        <Popover.Trigger aria-label="Thông báo" aria-describedby={countDescription} title={description}
            data-audience={audience} data-new-notification={attentionId ? "true" : undefined}
            className={`notification-bell group relative flex shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${audience === "recruiter" ? "size-11 rounded-xl border border-border bg-card text-foreground hover:bg-secondary hover:text-primary" : `rounded-full text-white/85 hover:bg-white hover:text-primary ${mobile ? "size-10 border border-white/15 bg-white/10 sm:hidden" : "size-9"}`}`}>
            {attentionId && <span key={`halo-${attentionId}`} className="notification-bell__halo" aria-hidden="true" />}
            <span key={attentionId ?? "idle"} className="notification-bell__motion"><BellRing className="size-[18px] stroke-[1.8] transition-transform group-hover:rotate-6" aria-hidden="true" /></span>
            {unread > 0 && <span key={`badge-${attentionId ?? "idle"}`} aria-hidden="true" className={`notification-bell__badge absolute top-0.5 right-0.5 flex min-w-4 items-center justify-center rounded-full px-1 py-0.5 text-[9px] font-bold leading-none ring-2 ${audience === "recruiter" ? "bg-primary text-primary-foreground ring-card" : "bg-warning text-white ring-brand-deep group-hover:ring-white"}`}>{unread > 99 ? "99+" : unread}</span>}
        </Popover.Trigger>
        <Popover.Portal><Popover.Positioner side="bottom" align="end" sideOffset={14} collisionPadding={16} className="z-[60]">
            <Popover.Popup className="flex max-h-[var(--available-height)] flex-col w-[min(25rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-float outline-none transition-[opacity,transform] data-starting:translate-y-2 data-starting:opacity-0 data-ending:opacity-0">
                <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4"><div><Popover.Title className="text-base font-semibold">Thông báo</Popover.Title><Popover.Description className="mt-1 text-xs text-muted-foreground">{unread > 0 ? `Bạn có ${unread} thông báo chưa đọc` : "Cập nhật mới nhất dành cho bạn"}</Popover.Description></div><Popover.Close aria-label="Đóng thông báo" className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-primary"><X className="size-4" /></Popover.Close></div>
                <div key={page} className="notification-scroll min-h-0 max-h-[min(26rem,calc(100dvh-15rem))] overflow-y-auto overscroll-contain"><NotificationList compact audience={audience} filters={filters} enabled={open} onOpen={item => {
                    if (audience === "candidate" || item.type === "chat_message" || item.type.startsWith("interview_") || recruiterApplicationDestination(item)) {
                        setOpen(false);
                        setPage(1);
                    }
                }} /></div>
                {audience === "recruiter" && inbox.data && inbox.data.meta.totalPages > 1 &&
                    <Pagination className="shrink-0 border-t border-border bg-card px-2 py-3" page={page} totalPages={inbox.data.meta.totalPages} onPageChange={setPage} />}
                {audience === "candidate" && <Link href="/candidate/notifications" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center gap-2 border-t border-border bg-secondary/40 px-4 text-sm font-semibold text-primary hover:bg-secondary">Xem tất cả thông báo<ArrowRight className="size-4" aria-hidden="true" /></Link>}
            </Popover.Popup>
        </Popover.Positioner></Popover.Portal>
    </Popover.Root>;
}
