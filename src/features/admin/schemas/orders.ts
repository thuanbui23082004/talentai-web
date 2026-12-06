import { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';

export const orderStatuses = ['CREATED', 'PENDING', 'PAID', 'CANCELLED', 'FAILED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED'] as const;
export const refundStatuses = ['PENDING', 'COMPLETED', 'MANUAL_REQUIRED', 'FAILED'] as const;
export const transactionStatuses = ['SUCCESS', 'FAILED', 'PENDING', 'REFUNDED'] as const;
const timestamp = z.iso.datetime({ offset: true });
const money = z.number().finite().nonnegative();
const meta = z.object({ page: z.number().int().positive(), pageSize: z.number().int().positive(), totalItems: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() });
export const adminOrderSchema: z.ZodType<components['schemas']['AdminOrder']> = z.object({
  id: z.uuid(), orderCode: z.string(), userId: z.uuid(), itemType: z.enum(['SUBSCRIPTION', 'JOB_BOOST', 'CV_VIEW_CREDITS']),
  itemId: z.string(), provider: z.string().optional(), amount: money, currency: z.string(),
  description: z.string().optional(), status: z.enum(orderStatuses), createdAt: timestamp,
  updatedAt: timestamp.optional(), expiresAt: timestamp.optional(),
});
export const adminOrderPageSchema = z.object({ items: z.array(adminOrderSchema), meta });
export const adminRefundSchema: z.ZodType<components['schemas']['AdminRefund']> = z.object({
  id: z.uuid(), orderId: z.uuid(), orderCode: z.string(), userId: z.uuid(), initiatedBy: z.uuid().optional(),
  amount: money, currency: z.string(), provider: z.string(), providerRefundId: z.string().optional(),
  reason: z.string(), source: z.enum(['ADMIN_API', 'SAGA_COMPENSATION']), status: z.enum(refundStatuses),
  createdAt: timestamp, updatedAt: timestamp.optional(),
});
export const adminRefundPageSchema = z.object({ items: z.array(adminRefundSchema), meta });
export const refundInputSchema = z.object({ reason: z.string().trim().min(1).max(500), amount: z.number().finite().positive().optional() }).strict();
export const manualRefundInputSchema = z.object({ providerRefundId: z.string().trim().min(1).max(150), note: z.string().trim().max(500).optional() }).strict();
export const adminTransactionSchema: z.ZodType<components['schemas']['AdminOrderTransaction']> = z.object({
  id: z.uuid(), orderId: z.uuid(), provider: z.string(), providerTxnId: z.string().optional(), providerOrderId: z.string().optional(),
  amount: money, currency: z.string(), status: z.enum(transactionStatuses), createdAt: timestamp,
});
export const adminOrderStatisticsSchema: z.ZodType<components['schemas']['AdminOrderStatistics']> = z.object({
  totalRevenue: money, totalOrders: z.number().int().nonnegative(), paidOrders: z.number().int().nonnegative(),
  pendingOrders: z.number().int().nonnegative(), cancelledOrders: z.number().int().nonnegative(), failedOrders: z.number().int().nonnegative(),
  refundedOrders: z.number().int().nonnegative(), refundPendingOrders: z.number().int().nonnegative(), revenueByProvider: z.record(z.string(), money),
});
export type AdminOrder = components['schemas']['AdminOrder'];
export type AdminRefund = components['schemas']['AdminRefund'];
export type RefundInput = z.infer<typeof refundInputSchema>;
export type ManualRefundInput = z.infer<typeof manualRefundInputSchema>;
