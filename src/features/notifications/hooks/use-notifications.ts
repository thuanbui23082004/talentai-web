"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { notificationKeys } from "../query-keys";
import { notifyOtherTabs } from "../read-sync";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "../services/notifications";
import type { NotificationFilters } from "../types";

export function useNotifications(filters: NotificationFilters, enabled = true) {
    const { user } = useSession();
    return useQuery({ queryKey: notificationKeys.list(user?.id, filters), queryFn: ({ signal }) => getNotifications(filters, signal), enabled: !!user && enabled });
}

export const latestFilters = { page: 1, pageSize: 5 };

export function useUnreadCount() {
    const { user } = useSession();
    return useQuery({
        queryKey: notificationKeys.list(user?.id, latestFilters),
        queryFn: ({ signal }) => getNotifications(latestFilters, signal),
        select: page => page.unreadCount,
        enabled: !!user,
        // The realtime provider already reconciles on visibility changes.
        refetchOnWindowFocus: false,
    });
}

export function useNotificationActions() {
    const { user } = useSession();
    const client = useQueryClient();
    const refresh = () => {
        if (!user) return;
        notifyOtherTabs(user.id);
        return client.invalidateQueries({ queryKey: notificationKeys.all(user.id) });
    };
    const read = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh });
    const readAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh });
    return { read, readAll };
}
