"use client";

import { useNotificationRealtime } from "../hooks/use-notification-realtime";

/** Mount once under the session and query providers, independently of how many bells are visible. */
export function NotificationRealtime() {
    useNotificationRealtime();
    return null;
}
