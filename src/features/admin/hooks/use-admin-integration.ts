import { useQuery } from '@tanstack/react-query';
import { adminKeys } from '@/features/admin/query-keys';
import { getAdminIntegration } from '@/features/admin/services/integration';

export function useAdminIntegration() {
  return useQuery({ queryKey: adminKeys.integration, queryFn: ({ signal }) => getAdminIntegration(signal), staleTime: 60_000, retry: false });
}
