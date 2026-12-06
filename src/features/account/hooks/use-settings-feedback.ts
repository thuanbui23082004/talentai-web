'use client';

import { useTranslations } from 'next-intl';
import { ZodError } from 'zod';
import { useToast } from '@/components/ui/toast';
import { SettingsError } from '../errors';

export function useSettingsFeedback() {
    const t = useTranslations('Settings');
    const { toast } = useToast();

    return {
        success(message: string) {
            toast({ title: t(message), variant: 'success' });
        },
        error(cause: unknown, message?: string) {
            const key = message ?? (cause instanceof SettingsError ? cause.key : cause instanceof ZodError ? cause.issues[0]?.message : 'request');
            const path = `errors.${key}`;
            const fallback = cause instanceof ZodError ? 'invalid' : 'request';
            toast({ title: t(t.has(path) ? path : `errors.${fallback}`), variant: 'error' });
        },
    };
}
