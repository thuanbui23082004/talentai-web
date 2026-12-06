"use client";

import { create } from "zustand";

type NotificationAttention = { userId: string; notificationId: string };
type AttentionState = {
    attention: NotificationAttention | null;
    show: (attention: NotificationAttention) => void;
    clear: () => void;
};

let resetTimer: ReturnType<typeof setTimeout> | undefined;

/** Shared by desktop/mobile bells; one short cue per new notification. Never stores credentials. */
export const useNotificationAttention = create<AttentionState>(set => ({
    attention: null,
    show: attention => {
        clearTimeout(resetTimer);
        set({ attention });
        resetTimer = setTimeout(() => {
            resetTimer = undefined;
            set({ attention: null });
        }, 2_400);
    },
    clear: () => {
        clearTimeout(resetTimer);
        resetTimer = undefined;
        set({ attention: null });
    },
}));
