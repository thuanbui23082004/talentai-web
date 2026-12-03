import { expect, test } from 'vitest';
import { adminOrderSchema, refundInputSchema, manualRefundInputSchema, orderStatuses } from '@/features/admin/schemas/orders';
import { canCancelOrder, canRequestRefund, orderLabels } from '@/features/admin/order-messages';
const order = adminOrderSchema.parse({ id: '10000000-0000-4000-8000-000000000010', orderCode: '1795600000000', userId: '10000000-0000-4000-8000-000000000011', itemType: 'SUBSCRIPTION', itemId: 'demo', amount: 100000, currency: 'VND', status: 'PAID', createdAt: '2026-11-27T10:00:00Z' });
test.each(orderStatuses)('all supported order states %s have schema and Vietnamese labels', status => { expect(adminOrderSchema.parse({ ...order, status }).status).toBe(status); expect(orderLabels[status]).toBeTruthy(); });
test('never coerces unknown state', () => { expect(adminOrderSchema.safeParse({ ...order, status: 'paid' }).success).toBe(false); });
test.each(orderStatuses)('cancel eligibility matches backend for %s', status => { expect(canCancelOrder({ ...order, status })).toBe(['CREATED', 'PENDING'].includes(status)); });
test('refund requires paid/refund pending and never duplicates outstanding or completed requests', () => {
  expect(canRequestRefund(order, [])).toBe(true);
  expect(canRequestRefund({ ...order, status: 'REFUND_PENDING' }, [])).toBe(true);
  expect(canRequestRefund({ ...order, status: 'PENDING' }, [])).toBe(false);
  expect(canRequestRefund({ ...order, status: 'REFUNDED' }, [])).toBe(false);
  const refund = { id: order.id, orderId: order.id, orderCode: order.orderCode, userId: order.userId, amount: order.amount, currency: 'VND', provider: 'VIETQR', reason: 'test', source: 'ADMIN_API' as const, status: 'MANUAL_REQUIRED' as const, createdAt: order.createdAt };
  expect(canRequestRefund(order, [refund])).toBe(false);
  expect(canRequestRefund(order, [{ ...refund, status: 'PENDING' }])).toBe(false);
  expect(canRequestRefund(order, [{ ...refund, status: 'COMPLETED' }])).toBe(false);
  expect(canRequestRefund({ ...order, status: 'REFUND_PENDING' }, [{ ...refund, status: 'FAILED' }])).toBe(true);
});
test('validates reason, optional full amount and actual manual reference DTO', () => {
  expect(refundInputSchema.safeParse({ reason: ' ' }).success).toBe(false);
  expect(refundInputSchema.parse({ reason: ' Test ' })).toEqual({ reason: 'Test' });
  expect(manualRefundInputSchema.safeParse({ providerRefundId: '', confirmed: true }).success).toBe(false);
  expect(manualRefundInputSchema.parse({ providerRefundId: ' TEST-REF ' })).toEqual({ providerRefundId: 'TEST-REF' });
});
