"use client";

import { Bell, RotateCw } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";
import { ActionFeedback } from '@/components/shared/action-feedback';
import { EmptyState } from "@/components/shared/empty-state";
import { FeedbackState } from "@/components/shared/feedback-state";
import { useNotificationActions, useNotifications } from "../hooks/use-notifications";
import { NotificationItem } from "./notification-item";
import type { Notification, NotificationFilters } from "../types";

export function NotificationList({ filters, compact, selectedId, onOpen, onSelect, onRead, enabled = true, audience = "candidate" }: { filters: NotificationFilters; compact?: boolean; selectedId?: string; onOpen?: (item: Notification) => void; onSelect?: (item: Notification) => void; onRead?: (item: Notification) => void; enabled?: boolean; audience?: "candidate" | "recruiter" }) {
    const query = useNotifications(filters, enabled);
    const { read } = useNotificationActions();
    if (query.isPending) return <div role="status" aria-label="Đang tải thông báo" className="space-y-3 p-4">{[1, 2, 3].map((key) => <Skeleton key={key} className="h-24 rounded-xl" />)}</div>;
    if (query.isError) return <FeedbackState className="m-4" kind="error" variant={compact ? "compact" : "section"} title="Không thể tải thông báo" description="Vui lòng kiểm tra kết nối và thử lại." action={<Button variant="outline" onClick={() => void query.refetch()}><RotateCw />Thử lại</Button>} />;
    if (!query.data.items.length) return <EmptyState className="m-4 border-0" compact={compact} icon={<Bell />} title={filters.isRead === false ? "Bạn đã đọc hết thông báo" : "Chưa có thông báo"} description="Các cập nhật mới sẽ xuất hiện tại đây." />;
    return <div>
        {read.isError && <ActionFeedback variant="error" title="Chưa thể đánh dấu đã đọc" description="Vui lòng mở lại thông báo để thử lại." />}
        <ul className={`space-y-2 ${compact ? "p-2" : "p-3 sm:p-5"}`}>{query.data.items.map((item) => <li key={item.id}><NotificationItem item={item} audience={audience} compact={compact} selected={selectedId === item.id} onSelect={onSelect ? () => onSelect(item) : undefined} onOpen={() => { if (!item.isRead) read.mutate(item.id, { onSuccess: updated => onRead?.(updated) }); onOpen?.(item); }} /></li>)}</ul>
    </div>;
}
