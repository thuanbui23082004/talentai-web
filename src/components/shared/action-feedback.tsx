'use client';

import { useEffect, useRef } from 'react';
import { useToast, type ToastOptions } from '@/components/ui/toast';

/** Route existing mutation feedback through the app's bottom-right toast. */
export function ActionFeedback({ title, description, variant = 'success' }: ToastOptions) {
    const { toast } = useToast();
    const shown = useRef('');
    useEffect(() => {
        const signature = JSON.stringify([title, description, variant]);
        if (!title || shown.current === signature) return;
        shown.current = signature;
        toast({ title, description, variant });
    }, [title, description, variant, toast]);
    return null;
}
