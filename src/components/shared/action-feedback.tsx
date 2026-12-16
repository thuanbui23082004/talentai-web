'use client';

import { useEffect, useRef } from 'react';
import { useToast, type ToastOptions } from '@/components/ui/toast';

/** Route existing mutation feedback through the app's bottom-right toast. */
export function ActionFeedback({
    title, description, variant = 'success', actions, progress, timeout, onClose, dismissible,
}: ToastOptions) {
    const { toast, dismiss } = useToast();
    const id = useRef<string | undefined>(undefined);
    const persistent = useRef(false);
    useEffect(() => {
        if (!title) return;
        persistent.current = variant === 'loading' || !!actions;
        // Strict Mode replays effects before paint. Only publish controls for the live mount.
        let cancelled = false;
        const show = () => {
            if (!cancelled) id.current = toast({ title, description, variant, actions, progress, timeout, onClose, dismissible }, id.current);
        };
        if (persistent.current) queueMicrotask(show);
        else show();
        return () => { cancelled = true; };
    }, [title, description, variant, actions, progress, timeout, onClose, dismissible, toast]);
    // Progress and recovery controls belong to the mounted operation.
    useEffect(() => {
        return () => {
            if (persistent.current && id.current) {
                dismiss(id.current);
                id.current = undefined;
            }
        };
    }, [dismiss]);
    return null;
}
