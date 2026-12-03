import { z } from 'zod';
import { apiClient, ApiError } from '@/lib/api';
import type { operations } from '@/lib/api/generated/schema';
import { adminOrderPageSchema, adminOrderSchema, adminRefundSchema, adminRefundPageSchema, adminTransactionSchema, adminOrderStatisticsSchema, refundInputSchema, manualRefundInputSchema, type RefundInput, type ManualRefundInput } from '@/features/admin/schemas/orders';

export type OrderFilters = NonNullable<operations['adminListOrders']['parameters']['query']>;
export type RefundFilters = NonNullable<operations['adminListRefunds']['parameters']['query']>;
export async function getAdminOrders(query: OrderFilters, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/orders', { params: { query }, signal });
  if (result.error) throw new ApiError('ADMIN_ORDERS_FAILED', result.response.status, result.error);
  return adminOrderPageSchema.parse(result.data);
}
export async function getAdminOrder(orderId: string, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/orders/{orderId}', { params: { path: { orderId } }, signal });
  if (result.error) throw new ApiError('ADMIN_ORDER_FAILED', result.response.status, result.error);
  return adminOrderSchema.parse(result.data);
}
export async function getAdminRefunds(query: RefundFilters, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/orders/refunds', { params: { query }, signal });
  if (result.error) throw new ApiError('ADMIN_REFUNDS_FAILED', result.response.status, result.error);
  return adminRefundPageSchema.parse(result.data);
}
export async function getOrderRefunds(orderId: string, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/orders/{orderId}/refunds', { params: { path: { orderId } }, signal });
  if (result.error) throw new ApiError('ADMIN_REFUNDS_FAILED', result.response.status, result.error);
  return z.array(adminRefundSchema).parse(result.data);
}
export async function getOrderTransactions(orderId: string, signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/orders/{orderId}/transactions', { params: { path: { orderId } }, signal });
  if (result.error) throw new ApiError('ADMIN_TRANSACTIONS_FAILED', result.response.status, result.error);
  return z.array(adminTransactionSchema).parse(result.data);
}
export async function getOrderStatistics(signal?: AbortSignal) {
  const result = await apiClient.GET('/admin/orders/statistics', { signal });
  if (result.error) throw new ApiError('ADMIN_ORDER_STATS_FAILED', result.response.status, result.error);
  return adminOrderStatisticsSchema.parse(result.data);
}
const pending = new Set<string>();
async function write<T>(id: string, operation: () => Promise<T>) {
  if (pending.has(id)) throw new ApiError('Đơn hàng đang được xử lý.', 409, 'CONFLICT');
  pending.add(id);
  try { return await operation(); } finally { pending.delete(id); }
}
export function refundOrder(orderId: string, input: RefundInput) {
  const body = refundInputSchema.parse(input);
  return write(orderId, async () => {
    const result = await apiClient.POST('/admin/orders/{orderId}/refund', { params: { path: { orderId } }, body });
    if (result.error) throw new ApiError('ADMIN_REFUND_FAILED', result.response.status, result.error);
    return adminRefundSchema.parse(result.data);
  });
}
export function completeManualRefund(orderId: string, input: ManualRefundInput) {
  const body = manualRefundInputSchema.parse(input);
  return write(orderId, async () => {
    const result = await apiClient.POST('/admin/orders/{orderId}/refund/complete-manual', { params: { path: { orderId } }, body });
    if (result.error) throw new ApiError('ADMIN_MANUAL_REFUND_FAILED', result.response.status, result.error);
    return adminRefundSchema.parse(result.data);
  });
}
export function cancelOrder(orderId: string) {
  return write(orderId, async () => {
    const result = await apiClient.POST('/admin/orders/{orderId}/cancel', { params: { path: { orderId } } });
    if (result.error) throw new ApiError('ADMIN_CANCEL_ORDER_FAILED', result.response.status, result.error);
    return adminOrderSchema.parse(result.data);
  });
}
