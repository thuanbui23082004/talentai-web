"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { isInterviewQueryForUser } from '@/lib/api/interview-query-metadata';
import { useToast } from "@/components/ui/toast";
import { useNotificationAttention } from "../attention-store";
import { NOTIFICATION_MESSAGES } from "../messages";
import { notificationKeys } from "../query-keys";
import { watchNotificationChanges } from "../services/notification-stream";
import { useNotifications } from "./use-notifications";
import type { Notification } from "../types";

const LATEST_NOTIFICATION = { page: 1, pageSize: 1 };

export function useNotificationRealtime() {
    const { user } = useSession();
    const queryClient = useQueryClient();
    const userId = user?.id;
    const { toast } = useToast();
    const latest = useNotifications(LATEST_NOTIFICATION);
    const previous = useRef<{ userId: string; id?: string; createdAt?: string } | null>(null);
    const showAttention = useNotificationAttention(state => state.show);
    const clearAttention = useNotificationAttention(state => state.clear);
    const announce = useEffectEvent((notification: Notification) => {
        if (!userId) return;
        showAttention({ userId, notificationId: notification.id });
        toast({
            title: notification.title,
            description: notification.body?.slice(0, 160) || NOTIFICATION_MESSAGES.newDescription,
            variant: "info",
        });
    });

    useEffect(() => {
        if (!userId) {
            previous.current = null;
            return;
        }
        if (!latest.isSuccess) return;
        const item = latest.data.items[0];
        const before = previous.current;
        previous.current = { userId, id: item?.id, createdAt: item?.createdAt };
        // Initial load and reconnects with the same latest item must not ring again.
        if (!item || !before || before.userId !== userId || before.id === item.id) return;
        if (before.createdAt && Date.parse(item.createdAt) < Date.parse(before.createdAt)) return;
        if (item.type.startsWith('interview_')) void queryClient.invalidateQueries({ predicate: query => isInterviewQueryForUser(query.meta, userId) });
        if (item.isRead) return;
        announce(item);
    }, [userId, latest.isSuccess, latest.data, queryClient]);

    useEffect(() => {
        if (!userId) return;
        const abort = new AbortController();
        let refreshTimer: ReturnType<typeof setTimeout> | undefined;

        function refresh() {
            if (abort.signal.aborted || refreshTimer) return;
            // Coalesce a burst of socket events into one REST refresh for this user's list and badge.
            refreshTimer = setTimeout(() => {
                refreshTimer = undefined;
                if (!abort.signal.aborted)
                    void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
            }, 150);
        }
        // A live socket may miss an event (e.g. another backend instance created it first).
        // Reconcile while visible even when connected, rather than keeping an old badge indefinitely.
        const catchUp = setInterval(() => { if (!document.hidden) refresh(); }, 30_000);
        void watchNotificationChanges({
            signal: abort.signal, onChange: refresh,
            onConnectionChange: connected => { if (connected) refresh(); },
        });

        return () => {
            abort.abort();
            clearTimeout(refreshTimer);
            clearInterval(catchUp);
            clearAttention();
        };
    }, [queryClient, userId, clearAttention]);
}
