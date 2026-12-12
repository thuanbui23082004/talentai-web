'use client';
import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminKeys } from '@/features/admin/query-keys';
import { getAdminOrders, getAdminRefunds, getOrderStatistics, type OrderFilters, type RefundFilters } from '@/features/admin/services/orders';
import { orderStatuses, refundStatuses } from '@/features/admin/schemas/orders';
import { orderLabels, refundLabels } from '@/features/admin/order-messages';
import { OrderDetail } from '@/features/admin/components/payments/order-detail';
import { RefundTable } from '@/features/admin/components/payments/refund-table';
import { ContentState } from '@/features/admin/components/content/content-shared';
import { formatVND } from '@/lib/utils';

export function AdminOrders() {
  const router = useRouter(), search = useSearchParams(), pathname = usePathname();
  const selected = search.get('orderId') ?? (pathname.startsWith('/admin/payments/') ? pathname.split('/')[3] : null);
  const [tab, setTab] = useState<'orders' | 'refunds'>('orders');
  const [page, setPage] = useState(1), [status, setStatus] = useState<NonNullable<OrderFilters['status']> | ''>('');
  const [provider, setProvider] = useState<NonNullable<OrderFilters['provider']> | ''>('');
  const [buyer, setBuyer] = useState(''), [userId, setUserId] = useState(''), [invalidBuyer, setInvalidBuyer] = useState(false);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const filters = { page, pageSize: 20, sort, ...(status ? { status } : {}), ...(provider ? { provider } : {}), ...(userId ? { userId } : {}) };
  const query = useQuery({ queryKey: adminKeys.orders(filters), queryFn: ({ signal }) => getAdminOrders(filters, signal), enabled: tab === 'orders', retry: false });
  const stats = useQuery({ queryKey: adminKeys.orderStatistics, queryFn: ({ signal }) => getOrderStatistics(signal), retry: false });
  function select(id: string | null) { router.replace(`/admin/payments${id ? '?orderId=' + encodeURIComponent(id) : ''}`, { scroll: false }); }
  return <div className="admin-users-page admin-orders-page"><div className="admin-users-heading"><div><h1>Quản lý đơn hàng</h1><p>Quản lý đơn hàng, giao dịch và yêu cầu hoàn tiền.</p></div><Button variant="outline" disabled={query.isFetching || stats.isFetching} onClick={() => { void query.refetch(); void stats.refetch(); }}>Làm mới</Button></div>
    <ContentState pending={stats.isPending} error={stats.error} retry={stats.refetch} />
    {stats.data && !stats.isError && <div className="admin-user-metrics admin-order-metrics">{[['Tổng đơn', stats.data.totalOrders], ['Đã thanh toán', stats.data.paidOrders], ['Chờ hoàn tiền', stats.data.refundPendingOrders], ['Đã hoàn tiền', stats.data.refundedOrders], ['Doanh thu đã thanh toán', formatVND(stats.data.totalRevenue)]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>}
    <div className="admin-access-buttons admin-order-sections" aria-label="Nội dung đơn hàng"><Button variant={tab === 'orders' ? 'default' : 'outline'} onClick={() => setTab('orders')}>Đơn hàng</Button><Button variant={tab === 'refunds' ? 'default' : 'outline'} onClick={() => setTab('refunds')}>Yêu cầu hoàn tiền</Button></div>
    {selected && <OrderDetail key={selected} orderId={selected} close={() => select(null)} />}
    {tab === 'orders' ? <>
      <div className="admin-user-filters admin-order-filters"><label>Trạng thái<select aria-label="Trạng thái" value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }}><option value="">Tất cả</option>{orderStatuses.map(value => <option key={value} value={value}>{orderLabels[value]}</option>)}</select></label>
        <label>Cổng thanh toán<select aria-label="Cổng thanh toán" value={provider} onChange={event => { setProvider(event.target.value as typeof provider); setPage(1); }}><option value="">Tất cả</option>{['VNPAY', 'MOMO', 'ZALOPAY', 'VIETQR'].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Sắp xếp đơn<select aria-label="Sắp xếp đơn" value={sort} onChange={event => { setSort(event.target.value as typeof sort); setPage(1); }}><option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option></select></label>
        <form className="admin-order-buyer-filter" onSubmit={event => { event.preventDefault(); const valid = !buyer.trim() || z.uuid().safeParse(buyer.trim()).success; setInvalidBuyer(!valid); if (valid) { setUserId(buyer.trim()); setPage(1); } }}><label>Mã người mua<Input value={buyer} onChange={event => setBuyer(event.target.value)} aria-invalid={invalidBuyer} placeholder="UUID người mua" /></label><Button variant="outline" type="submit">Lọc người mua</Button>{invalidBuyer && <p role="alert" className="admin-error">Nhập đúng UUID người mua hoặc để trống.</p>}</form>
      </div>
      <ContentState pending={query.isPending} error={query.error} retry={query.refetch} />
      {query.data && !query.isError && <>{query.data.items.length ? <div className="admin-table-scroll"><table className="admin-users-table admin-orders-table"><thead><tr>{['Mã đơn', 'Người mua', 'Cổng thanh toán', 'Số tiền', 'Trạng thái', 'Ngày tạo', 'Thao tác'].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead><tbody>{query.data.items.map(order => <tr key={order.id}><td>{order.orderCode}</td><td>{order.userId}</td><td>{order.provider || '—'}</td><td>{order.currency === 'VND' ? formatVND(order.amount) : `${order.amount} ${order.currency}`}</td><td><span className="admin-badge">{orderLabels[order.status]}</span></td><td>{new Date(order.createdAt).toLocaleString('vi-VN')}</td><td><Button variant="ghost" aria-haspopup="dialog" onClick={() => select(order.id)}>Xem chi tiết</Button></td></tr>)}</tbody></table></div> : <p className="admin-state">Không có đơn hàng phù hợp.</p>}
        <Pagination page={page} pages={query.data.meta.totalPages} total={query.data.meta.totalItems} busy={query.isFetching} setPage={setPage} label="đơn hàng" /></>}
    </> : <RefundList select={select} />}
  </div>;
}

function RefundList({ select }: { select: (id: string) => void }) {
  const [page, setPage] = useState(1), [status, setStatus] = useState<NonNullable<RefundFilters['status']> | ''>(''), [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const filters = { page, pageSize: 20, sort, ...(status ? { status } : {}) };
  const query = useQuery({ queryKey: adminKeys.refunds(filters), queryFn: ({ signal }) => getAdminRefunds(filters, signal), retry: false });
  return <section aria-label="Danh sách hoàn tiền"><h2>Yêu cầu hoàn tiền</h2><p>Theo dõi tiến độ xử lý các yêu cầu hoàn tiền.</p><div className="admin-user-filters"><label>Trạng thái hoàn tiền<select aria-label="Trạng thái hoàn tiền" value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }}><option value="">Tất cả</option>{refundStatuses.map(value => <option key={value} value={value}>{refundLabels[value]}</option>)}</select></label><label>Sắp xếp hoàn tiền<select aria-label="Sắp xếp hoàn tiền" value={sort} onChange={event => { setSort(event.target.value as typeof sort); setPage(1); }}><option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option></select></label><Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Tải lại danh sách hoàn tiền</Button></div>
    <ContentState pending={query.isPending} error={query.error} retry={query.refetch} />{query.data && !query.isError && <><RefundTable items={query.data.items} select={select} /><Pagination page={page} pages={query.data.meta.totalPages} total={query.data.meta.totalItems} busy={query.isFetching} setPage={setPage} label="yêu cầu" /></>}
  </section>;
}
function Pagination({ page, pages, total, busy, setPage, label }: { page: number; pages: number; total: number; busy: boolean; setPage: (page: number) => void; label: string }) {
  return <div className="admin-user-pagination"><span>{total} {label}</span><Button variant="outline" disabled={page <= 1 || busy} onClick={() => setPage(page - 1)}>Trang trước</Button><span>Trang {page} / {Math.max(1, pages)}</span><Button variant="outline" disabled={page >= pages || busy} onClick={() => setPage(page + 1)}>Trang sau</Button></div>;
}
