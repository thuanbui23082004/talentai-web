'use client';
import { Button } from '@/components/ui/button';
import { refundLabels, refundSourceLabels } from '@/features/admin/order-messages';
import type { AdminRefund } from '@/features/admin/schemas/orders';
import { formatVND } from '@/lib/utils';

export function RefundTable({ items, select }: { items: AdminRefund[]; select?: (orderId: string) => void }) {
  if (!items.length) return <p className="admin-state">Chưa có yêu cầu hoàn tiền.</p>;
  return <div className="admin-table-scroll"><table className="admin-users-table"><thead><tr>{['Yêu cầu / Đơn hàng', 'Số tiền', 'Trạng thái', 'Phương thức / Tham chiếu', 'Lý do / Nguồn', 'Người thực hiện', 'Thời gian'].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
    <tbody>{items.map(item => <tr key={item.id}><td><strong>{item.orderCode}</strong><small className="admin-content-aliases">Yêu cầu: {item.id}</small><small className="admin-content-aliases">Đơn: {item.orderId}</small>{select && <Button variant="ghost" aria-haspopup="dialog" onClick={() => select(item.orderId)}>Xem đơn hàng</Button>}</td>
      <td>{item.currency === 'VND' ? formatVND(item.amount) : `${item.amount} ${item.currency}`}</td><td><span className="admin-badge">{refundLabels[item.status]}</span></td>
      <td>{item.provider}<small className="admin-content-aliases">{item.providerRefundId || 'Chưa có mã tham chiếu'}</small></td><td><p className="admin-content-text">{item.reason}</p><small>{refundSourceLabels[item.source]}</small></td>
      <td>{item.initiatedBy || 'Tự động / chưa xác định'}<small className="admin-content-aliases">Người mua: {item.userId}</small></td>
      <td>Yêu cầu: {new Date(item.createdAt).toLocaleString('vi-VN')}<small className="admin-content-aliases">Cập nhật: {item.updatedAt ? new Date(item.updatedAt).toLocaleString('vi-VN') : '—'}</small></td></tr>)}</tbody></table></div>;
}
