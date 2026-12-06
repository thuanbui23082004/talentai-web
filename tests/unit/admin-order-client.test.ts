import { afterEach, expect, test, vi } from 'vitest';
const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/api')>(), apiClient: { POST: post } }));
import { refundOrder, completeManualRefund, cancelOrder } from '@/features/admin/services/orders';
const id = '10000000-0000-4000-8000-000000000010';
const row = { id: '10000000-0000-4000-8000-000000000021', orderId: id, orderCode: '1795600000000', userId: '10000000-0000-4000-8000-000000000011', amount: 100000, currency: 'VND', provider: 'VIETQR', reason: 'Test', source: 'ADMIN_API', status: 'MANUAL_REQUIRED', createdAt: '2026-11-27T10:00:00Z' };
afterEach(() => post.mockReset());
test('client rejects simultaneous writes across actions and never queues/retries them', async () => {
  let release!: (value: unknown) => void;
  post.mockImplementation(() => new Promise(resolve => { release = resolve; }));
  const first = refundOrder(id, { reason: 'Test' });
  await expect(cancelOrder(id)).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });
  await expect(completeManualRefund(id, { providerRefundId: 'TEST' })).rejects.toMatchObject({ status: 409 });
  expect(post).toHaveBeenCalledTimes(1);
  release({ data: row, response: new Response() });
  await expect(first).resolves.toMatchObject({ status: 'MANUAL_REQUIRED' });
});
test('validates input before any network request', () => {
  expect(() => refundOrder(id, { reason: ' ' })).toThrow();
  expect(() => completeManualRefund(id, { providerRefundId: '' })).toThrow();
  expect(post).not.toHaveBeenCalled();
});
test('surfaces backend failure and releases guard without retry', async () => {
  post.mockResolvedValue({ error: { error: { code: 'CONFLICT', message: 'Controlled message' } }, response: new Response(null, { status: 409 }) });
  await expect(refundOrder(id, { reason: 'Test' })).rejects.toMatchObject({ status: 409 });
  expect(post).toHaveBeenCalledTimes(1);
  post.mockResolvedValue({ data: { ...row, status: 'COMPLETED', providerRefundId: 'TEST-REF' }, response: new Response() });
  await expect(completeManualRefund(id, { providerRefundId: 'TEST-REF' })).resolves.toMatchObject({ status: 'COMPLETED' });
  expect(post).toHaveBeenCalledTimes(2);
});
