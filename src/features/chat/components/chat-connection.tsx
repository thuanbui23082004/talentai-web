"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth";
import { watchChanges } from "@/lib/api/watch-changes";
import { chatKeys } from "../query-keys";

const Connection = createContext<boolean | null>(null);
export const useChatConnection = () => useContext(Connection);

export function ChatConnection({ children }: { children: ReactNode }) {
    const { user } = useSession();
    const userId = user?.role === "candidate" || user?.role === "recruiter" ? user.id : undefined;
    const client = useQueryClient();
    const [connected, setConnected] = useState<boolean | null>(null);

    useEffect(() => {
        if (!userId) return;
        const queryKey = chatKeys.all(userId);
        const abort = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        let offline: ReturnType<typeof setTimeout> | undefined;
        let polling: ReturnType<typeof setInterval> | undefined;
        function refresh() {
            if (timer || abort.signal.aborted) return;
            timer = setTimeout(() => {
                timer = undefined;
                void client.invalidateQueries({ queryKey });
            }, 100);
        }
        function status(online: boolean) {
            clearTimeout(offline);
            clearInterval(polling);
            // A normal stream renewal lasts about a second. Avoid flashing an offline notice.
            if (online) setConnected(true);
            else offline = setTimeout(() => setConnected(false), 1800);
            // Normal stream renewal sends a change every minute. Keep a slower
            // watchdog for stalled connections and the fast fallback when offline.
            polling = setInterval(() => {
                if (!document.hidden && navigator.onLine) refresh();
            }, online ? 75000 : 8000);
        }
        const lost = () => status(false);
        window.addEventListener("offline", lost);
        window.addEventListener("online", refresh);
        void watchChanges("chat", { signal: abort.signal, onChange: refresh, onConnectionChange: status });
        return () => {
            abort.abort();
            clearTimeout(timer);
            clearTimeout(offline);
            clearInterval(polling);
            window.removeEventListener("offline", lost);
            window.removeEventListener("online", refresh);
        };
    }, [client, userId]);
    return <Connection.Provider value={connected}>{children}</Connection.Provider>;
}
