"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { notificationKeys } from "../query-keys";
import { watchNotificationChanges } from "../services/notification-stream";

export function useNotificationRealtime() {
    const { user } = useSession();
    const queryClient = useQueryClient();
    const userId = user?.id;

    useEffect(() => {
        if (!userId) return;
        const abort = new AbortController();
        let refreshTimer: ReturnType<typeof setTimeout> | undefined;
        let fallback: ReturnType<typeof setInterval> | undefined;

        function refresh() {
            if (abort.signal.aborted || refreshTimer) return;
            // Coalesce a burst of socket events into one REST refresh for this user's list and badge.
            refreshTimer = setTimeout(() => {
                refreshTimer = undefined;
                if (!abort.signal.aborted)
                    void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
            }, 150);
        }
        function setConnected(connected: boolean) {
            if (abort.signal.aborted) return;
            if (connected) {
                clearInterval(fallback);
                fallback = undefined;
            } else {
                fallback ??= setInterval(refresh, 30_000);
            }
        }
        setConnected(false);
        void watchNotificationChanges({ signal: abort.signal, onChange: refresh, onConnectionChange: setConnected });

        return () => {
            abort.abort();
            clearTimeout(refreshTimer);
            clearInterval(fallback);
        };
    }, [queryClient, userId]);
}
