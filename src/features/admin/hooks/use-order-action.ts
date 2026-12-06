import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cancelOrder, completeManualRefund, refundOrder } from '@/features/admin/services/orders';
import type { AdminOrder, AdminRefund, ManualRefundInput, RefundInput } from '@/features/admin/schemas/orders';

export type OrderAction = { kind: 'cancel' } | { kind: 'refund'; input: RefundInput } | { kind: 'manual'; input: ManualRefundInput };
export function useOrderAction(orderId: string) {
  const cache = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (action: OrderAction): Promise<AdminOrder | AdminRefund> => action.kind === 'cancel' ? cancelOrder(orderId)
      : action.kind === 'manual' ? completeManualRefund(orderId, action.input) : refundOrder(orderId, action.input),
    // Also re-read after an uncertain failure: the gateway may have committed before a timeout.
    onSettled: () => cache.invalidateQueries({ queryKey: ['admin'] }),
  });
}
