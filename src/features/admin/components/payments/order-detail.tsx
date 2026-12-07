'use client';
import { ActionFeedback } from "@/components/shared/action-feedback";

import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal, ModalContent } from '@/components/ui/modal';
import { ContentState } from '@/features/admin/components/content/content-shared';
import { RefundTable } from '@/features/admin/components/payments/refund-table';
import { adminKeys } from '@/features/admin/query-keys';
import { getAdminOrder, getOrderRefunds, getOrderTransactions } from '@/features/admin/services/orders';
import { useOrderAction, type OrderAction } from '@/features/admin/hooks/use-order-action';
import { canCancelOrder, canRequestRefund, orderError, orderLabels, refundLabels, transactionLabels } from '@/features/admin/order-messages';
import { refundInputSchema, manualRefundInputSchema, type AdminOrder } from '@/features/admin/schemas/orders';
import { formatVND } from '@/lib/utils';
import { AdminDetailDialog } from '../admin-detail-dialog';

export function OrderDetail({ orderId, close }: { orderId: string; close: () => void }) {
  const detail = useQuery({ queryKey: adminKeys.order(orderId), queryFn: ({ signal }) => getAdminOrder(orderId, signal), retry: false });
  const refunds = useQuery({ queryKey: adminKeys.orderRefunds(orderId), queryFn: ({ signal }) => getOrderRefunds(orderId, signal), retry: false });
  const transactions = useQuery({ queryKey: adminKeys.orderTransactions(orderId), queryFn: ({ signal }) => getOrderTransactions(orderId, signal), retry: false });
  const [action, setAction] = useState<OrderAction['kind'] | null>(null), [notice, setNotice] = useState('');
  const mutation = useOrderAction(orderId);
  const order = detail.data;
  async function submit(input: OrderAction) {
    setNotice('');
    try {
      const result = await mutation.mutateAsync(input);
      setAction(null);
      setNotice(input.kind === 'cancel' ? 'Đã hủy đơn hàng.' : 'status' in result && result.status === 'COMPLETED'
        ? 'Đã hoàn tiền.' : 'status' in result && result.status === 'MANUAL_REQUIRED'
        ? 'Đã tiếp nhận yêu cầu. Cần chuyển khoản hoàn tiền và xác nhận riêng sau khi có chứng từ.' : 'Đã tiếp nhận yêu cầu; việc hoàn tiền chưa được xác nhận hoàn tất.');
    } catch { /* The dialog shows only controlled error messages. */ }
  }
  return <AdminDetailDialog title="Chi tiết đơn hàng" onClose={close} busy={mutation.isPending}>
    <ContentState pending={detail.isPending} error={detail.error} retry={detail.refetch} />
    {notice && <ActionFeedback title={notice} />}
    {order && !detail.error && <><dl className="admin-user-fields">{[['Mã đơn', order.orderCode], ['Mã người mua', order.userId], ['Loại sản phẩm', order.itemType], ['Mã sản phẩm', order.itemId], ['Mô tả', order.description || '—'], ['Cổng thanh toán', order.provider || '—'], ['Trạng thái', orderLabels[order.status]], ['Số tiền', order.currency === 'VND' ? formatVND(order.amount) : `${order.amount} ${order.currency}`], ['Ngày tạo', new Date(order.createdAt).toLocaleString('vi-VN')]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="admin-detail-actions"><Button variant="outline" title="Cập nhật thông tin và trạng thái mới nhất của đơn hàng" disabled={mutation.isPending || detail.isFetching} onClick={() => void detail.refetch()}><RefreshCw size={16} aria-hidden="true" />Tải lại đơn hàng</Button>
        {canCancelOrder(order) && <Button variant="outline" disabled={mutation.isPending || detail.isFetching} onClick={() => { mutation.reset(); setAction('cancel'); }}>Hủy đơn hàng</Button>}
        {refunds.data && !refunds.isError && canRequestRefund(order, refunds.data) && <Button disabled={mutation.isPending || refunds.isFetching || detail.isFetching} onClick={() => { mutation.reset(); setAction('refund'); }}>Yêu cầu hoàn tiền</Button>}
        {order.status === 'REFUND_PENDING' && <Button disabled={mutation.isPending || detail.isFetching} onClick={() => { mutation.reset(); setAction('manual'); }}>Xác nhận hoàn thủ công</Button>}
      </div>
      {order.status === 'REFUND_PENDING' && <p className="admin-content-muted">Đơn đang chờ hoàn tiền. Không tạo yêu cầu trùng; chỉ xác nhận thủ công sau khi kế toán đã chuyển tiền và có mã tham chiếu.</p>}
      <section className="admin-order-section" aria-labelledby="order-refunds-heading">
      <div className="admin-order-section-heading"><h3 id="order-refunds-heading">Lịch sử hoàn tiền</h3><Button variant="outline" title="Cập nhật danh sách yêu cầu và kết quả hoàn tiền của đơn hàng" disabled={refunds.isFetching || mutation.isPending} onClick={() => void refunds.refetch()}><RefreshCw size={16} aria-hidden="true" />Tải lại hoàn tiền</Button></div>
      <ContentState pending={refunds.isPending} error={refunds.error} retry={refunds.refetch} />{refunds.data && !refunds.isError && <RefundTable items={refunds.data} />}
      </section>
      <section className="admin-order-section" aria-labelledby="order-transactions-heading">
      <div className="admin-order-section-heading"><h3 id="order-transactions-heading">Lịch sử giao dịch</h3><Button variant="outline" title="Cập nhật các giao dịch thanh toán được ghi nhận cho đơn hàng" disabled={transactions.isFetching || mutation.isPending} onClick={() => void transactions.refetch()}><RefreshCw size={16} aria-hidden="true" />Tải lại giao dịch</Button></div>
      <ContentState pending={transactions.isPending} error={transactions.error} retry={transactions.refetch} />
      {transactions.data && !transactions.isError && (transactions.data.length ? <div className="admin-table-scroll"><table className="admin-users-table"><thead><tr>{['Mã giao dịch', 'Cổng / Tham chiếu', 'Số tiền', 'Trạng thái', 'Thời gian'].map(title => <th scope="col" key={title}>{title}</th>)}</tr></thead><tbody>{transactions.data.map(item => <tr key={item.id}><td>{item.id}</td><td>{item.provider}<small className="admin-content-aliases">{item.providerTxnId || '—'}</small><small className="admin-content-aliases">Đơn tại cổng: {item.providerOrderId || '—'}</small></td><td>{item.currency === 'VND' ? formatVND(item.amount) : `${item.amount} ${item.currency}`}</td><td><span className="admin-badge">{transactionLabels[item.status]}</span></td><td>{new Date(item.createdAt).toLocaleString('vi-VN')}</td></tr>)}</tbody></table></div> : <p className="admin-state">Chưa có giao dịch.</p>)}
      </section>
      <Modal open={action !== null} onOpenChange={open => { if (!open && !mutation.isPending) setAction(null); }}>
        {action && <OrderConfirmation key={action} kind={action} order={order} busy={mutation.isPending} error={mutation.error} submit={submit} refunds={refunds.data?.map(item => `${item.id}: ${refundLabels[item.status]}`).join('; ')} />}
      </Modal>
    </>}
  </AdminDetailDialog>;
}

function OrderConfirmation({ kind, order, busy, error, submit, refunds }: { kind: OrderAction['kind']; order: AdminOrder; busy: boolean; error: unknown; submit: (input: OrderAction) => Promise<void>; refunds?: string }) {
  const [reason, setReason] = useState(''), [reference, setReference] = useState(''), [note, setNote] = useState(''), [confirmed, setConfirmed] = useState(false), [invalid, setInvalid] = useState(false);
  const sending = useRef(false);
  const title = kind === 'cancel' ? 'Xác nhận hủy đơn hàng' : kind === 'manual' ? 'Xác nhận đã chuyển khoản hoàn tiền' : 'Xác nhận yêu cầu hoàn tiền';
  const refund = refundInputSchema.safeParse({ reason });
  const manual = manualRefundInputSchema.safeParse({ providerRefundId: reference, note });
  const valid = kind === 'cancel' || kind === 'refund' && refund.success || kind === 'manual' && manual.success && confirmed;
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) { setInvalid(true); return; }
    if (sending.current || busy) return;
    sending.current = true;
    try { await submit(kind === 'cancel' ? { kind } : kind === 'refund' && refund.success ? { kind, input: refund.data } : { kind: 'manual', input: manualRefundInputSchema.parse({ providerRefundId: reference, note }) }); }
    finally { sending.current = false; }
  }
  return <ModalContent title={title} description="Kiểm tra thông tin đơn hàng trước khi xác nhận."><form className="admin-content-form" onSubmit={send}>
    <p>Đơn <strong>{order.orderCode}</strong> · {orderLabels[order.status]}</p><p>{kind === 'cancel' ? 'Giá trị đơn' : 'Hoàn toàn bộ'}: <strong>{order.currency === 'VND' ? formatVND(order.amount) : `${order.amount} ${order.currency}`}</strong> · {order.provider || '—'}</p>
    {kind === 'cancel' ? <p>Chỉ hủy đơn chưa thanh toán. Thao tác này không thực hiện hoàn tiền.</p> : kind === 'refund' ? <label>Lý do hoàn tiền<Textarea value={reason} onChange={event => { setReason(event.target.value); setInvalid(false); }} maxLength={500} aria-invalid={invalid && !refund.success} required disabled={busy} /></label> : <>
      <p>Lịch sử yêu cầu: {refunds || 'Chưa có yêu cầu được ghi nhận.'}</p><p>Thao tác này ghi nhận tiền đã chuyển, không thực hiện chuyển khoản giúp bạn.</p>
      <label>Mã giao dịch hoàn tiền<Input value={reference} onChange={event => { setReference(event.target.value); setInvalid(false); }} maxLength={150} required disabled={busy} /></label>
      <label>Ghi chú đối soát<Textarea value={note} onChange={event => setNote(event.target.value)} maxLength={500} disabled={busy} /></label>
      <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={busy} /> Tôi đã đối chiếu chứng từ và xác nhận tiền đã được chuyển lại cho khách.</label>
    </>}
    {invalid && <p role="alert" className="admin-error">{kind === 'refund' ? 'Nhập lý do từ 1 đến 500 ký tự.' : 'Nhập mã giao dịch từ 1 đến 150 ký tự và xác nhận đã đối chiếu chứng từ.'}</p>}
    {error != null && <ActionFeedback variant="error" title={orderError(error)} />}
    <Button type="submit" disabled={busy || kind === 'manual' && !confirmed}>{busy ? 'Đang xử lý…' : 'Xác nhận thực hiện'}</Button>
  </form></ModalContent>;
}
