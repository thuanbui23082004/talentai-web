'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminKeys } from '@/features/admin/query-keys';
import type { ManagedUser } from '@/features/admin/schemas/users';
import { deleteAdminUser } from '@/features/admin/services/users';

export function useDeleteAdminUser(userId: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => deleteAdminUser(userId, reason), retry: false,
    onSuccess: async () => {
      // Only the confirmed 204 changes local state. Preserve the record for its audit history.
      await cache.cancelQueries({ queryKey: adminKeys.user(userId) });
      cache.setQueryData<ManagedUser>(adminKeys.user(userId), previous => previous
        ? { ...previous, status: 'deleted', canUnlock: false, lockReason: undefined, lockedUntil: undefined }
        : undefined);
      // Deletion affects users, statistics, moderation history and owned content.
      void cache.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}
