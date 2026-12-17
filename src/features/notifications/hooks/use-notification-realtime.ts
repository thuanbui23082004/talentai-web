"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { isInterviewQueryForUser } from '@/lib/api/interview-query-metadata';
import { useToast } from "@/components/ui/toast";
import { useNotificationAttention } from "../attention-store";
import { NOTIFICATION_MESSAGES } from "../messages";
import { notificationKeys } from "../query-keys";
import { listenForReads } from "../read-sync";
import { watchChanges } from "@/lib/api/watch-changes";
import { latestFilters, useNotifications } from "./use-notifications";
import type { Notification } from "../types";

export function useNotificationRealtime() {
    const { user } = useSession();
    const queryClient = useQueryClient();
    const userId = user?.id;
    const { toast } = useToast();
    const latest = useNotifications(latestFilters);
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
        const previousIndex = latest.data.items.findIndex(entry => entry.id === before.id);
        const incoming = previousIndex < 0 ? latest.data.items : latest.data.items.slice(0, previousIndex);
        if (incoming.some(entry => entry.type.startsWith('interview_')))
            void queryClient.invalidateQueries({ predicate: query => isInterviewQueryForUser(query.meta, userId) });
        if (incoming.some(entry => entry.type.startsWith('application_') || entry.type.startsWith('interview_')))
            void queryClient.invalidateQueries({ queryKey: ['candidate-application-tracking', userId] });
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
        // The BFF sends a change on each stream opening (including the 60s renewal).
        // Poll only while disconnected, with a watchdog for stalled streams.
        let connected = false;
        let lastSync = 0;
        const stopListening = listenForReads(userId, refresh);
        function catchUp() {
            if (!document.hidden && navigator.onLine) {
                lastSync = Date.now();
                refresh();
            }
        }
        const interval = setInterval(() => {
            if (!connected || Date.now() - lastSync >= 75_000) catchUp();
        }, 15_000);
        document.addEventListener("visibilitychange", catchUp);
        window.addEventListener("online", catchUp);
        void watchChanges("notifications", {
            signal: abort.signal,
            onChange: () => { lastSync = Date.now(); refresh(); },
            onConnectionChange: online => { connected = online; },
        });

        return () => {
            abort.abort();
            clearTimeout(refreshTimer);
            stopListening?.();
            document.removeEventListener("visibilitychange", catchUp);
            window.removeEventListener("online", catchUp);
            clearInterval(interval);
            clearAttention();
        };
    }, [queryClient, userId, clearAttention]);
}
