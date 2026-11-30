'use client';

import Link from 'next/link';
import { ArrowRight, CalendarDays, CheckCircle2, CircleX, Clock3, CreditCard, Hash, ReceiptText, RefreshCw, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/shared/empty-state';
import { ServiceFrame } from './service-frame';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { FeedbackState } from '@/components/shared/feedback-state';
import { formatDate, formatVND } from '@/lib/utils';
import { usePaymentHistory } from '../hooks/use-payment-history';
import { useSubscriptionPlans } from '../hooks/use-subscription-plans';
import { paymentHistoryStates, paymentProviderLabels } from '../payment-presentation';
import type { SubscriptionOrderState } from '../types';

export function PaymentHistoryPage({ page = 1, status }: { page?: number; status?: SubscriptionOrderState }) {
  const t = useTranslations('RecruiterServices');
  const router = useRouter();
  const query = usePaymentHistory({ page, pageSize: 10, status });
  const plans = useSubscriptionPlans();
  const go = (nextPage: number, nextStatus = status) => {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set('page', String(nextPage));
    if (nextStatus) params.set('status', nextStatus);
    router.push(`/recruiter/payment-history${params.size ? `?${params}` : ''}`, { scroll: false });
  };
  const reset = () => router.push('/recruiter/payment-history', { scroll: false });

  return <ServiceFrame active="payment-history">
    <header className="service-page-heading">
      <h1>{t('paymentHistoryTitle')}</h1>
      <p>{t('paymentHistorySubtitle')}</p>
    </header>
    <section aria-label={t('paymentHistoryTitle')} className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-border bg-card p-4">
        <div className="w-full sm:w-64"><label id="payment-status-label" className="mb-2 block text-sm font-medium">Trạng thái thanh toán</label><Select aria-labelledby="payment-status-label" value={status ?? 'ALL'} options={[{ value: 'ALL', label: 'Tất cả trạng thái' }, ...Object.entries(paymentHistoryStates).map(([value, label]) => ({ value, label }))]} onValueChange={value => { if (value === 'ALL') reset(); else if (value && Object.hasOwn(paymentHistoryStates, value)) go(1, value as SubscriptionOrderState); }} /></div>
        <Button variant="outline" loading={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} aria-hidden="true" />Làm mới</Button>
      </div>
      {query.isPending ? <div role="status" aria-label="Đang tải lịch sử thanh toán" className="space-y-3">{[1, 2, 3].map(key => <Skeleton key={key} className="h-32 rounded-xl" />)}</div> : query.isError ? <FeedbackState kind="error" title="Không thể tải lịch sử thanh toán" description="Vui lòng kiểm tra phiên đăng nhập hoặc thử lại để xem giao dịch mới nhất." action={<Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button>} /> : !query.data?.items.length ? <EmptyState
        headingAs="h2"
        icon={<ReceiptText aria-hidden="true" />}
        title={status || page > 1 ? 'Không có giao dịch phù hợp' : 'Chưa có giao dịch thanh toán'}
        description={status || page > 1 ? 'Thử chọn trạng thái khác hoặc quay về trang đầu.' : 'Các đơn hàng của bạn sẽ xuất hiện tại đây sau khi đăng ký gói.'}
        action={status || page > 1 ? <Button variant="outline" onClick={reset}>Xem tất cả giao dịch</Button> : <Link className="service-primary-link" href="/recruiter/pricing">{t('paymentHistoryExplorePlans')}<ArrowRight size={16} aria-hidden="true" /></Link>}
      /> : <>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm text-muted-foreground" role="status"><p><strong className="font-semibold text-foreground">{query.data.meta.totalItems}</strong> giao dịch{status ? ` · ${paymentHistoryStates[status]}` : ''}</p><p>Trang {page} / {query.data.meta.totalPages}</p></div>
        <ul className="space-y-4" aria-label="Danh sách giao dịch">{query.data.items.map(order => {
          const plan = plans.data?.find(plan => plan.id === order.itemId);
          const name = plan?.name || order.description?.trim() || (order.itemType === 'SUBSCRIPTION' ? 'Đăng ký gói dịch vụ' : order.itemType === 'JOB_BOOST' ? 'Đẩy tin tuyển dụng' : 'Lượt xem hồ sơ');
          const StatusIcon = order.status === 'PAID' ? CheckCircle2 : order.status === 'PENDING' || order.status === 'CREATED' ? Clock3 : order.status === 'REFUNDED' ? RotateCcw : CircleX;
          return <li key={order.orderId}><article className="grid min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-[border-color,box-shadow] hover:border-primary/25 hover:shadow-md motion-reduce:transition-none lg:grid-cols-[minmax(0,1fr)_240px]">
            <div className="min-w-0 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><ReceiptText size={21} aria-hidden="true" /></span><div className="min-w-0"><p className="mb-1 text-xs text-muted-foreground">{order.itemType === 'SUBSCRIPTION' ? 'Gói dịch vụ tuyển dụng' : 'Giao dịch dịch vụ'}</p><h2 className="break-words text-base font-semibold leading-relaxed">{name}</h2></div></div>
                <Badge variant={order.status === 'PAID' ? 'new' : order.status === 'PENDING' || order.status === 'CREATED' ? 'hot' : 'neutral'} className={`min-h-7 shrink-0 gap-1.5 rounded-full px-2.5 text-xs ${order.status === 'FAILED' ? 'border-destructive/15 bg-destructive/10 text-destructive' : ''}`}><StatusIcon aria-hidden="true" />{paymentHistoryStates[order.status]}</Badge>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-border/70 pt-4 sm:grid-cols-[minmax(0,1.3fr)_1fr_1fr]">
                <div className="col-span-2 min-w-0 sm:col-span-1"><dt className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Hash size={13} aria-hidden="true" />Mã đơn</dt><dd className="break-all text-sm font-medium tabular-nums">{order.orderCode ?? order.orderId}</dd></div>
                <div><dt className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays size={13} aria-hidden="true" />Ngày tạo</dt><dd className="text-sm font-medium tabular-nums">{order.createdAt ? formatDate(order.createdAt) : 'Chưa có ngày tạo'}</dd></div>
                <div><dt className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><CreditCard size={13} aria-hidden="true" />Phương thức</dt><dd className="break-words text-sm font-medium">{order.paymentProvider ? paymentProviderLabels[order.paymentProvider] ?? 'Cổng thanh toán khác' : 'Chưa xác định'}</dd></div>
              </dl>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-secondary/30 p-5 sm:px-6 lg:flex-col lg:items-start lg:justify-center lg:border-t-0 lg:border-l">
              <div><p className="mb-1.5 text-xs text-muted-foreground">Số tiền giao dịch</p><strong className="block text-xl font-bold tracking-tight text-primary tabular-nums">{order.currency === 'VND' ? formatVND(order.amount) : `${order.amount} ${order.currency}`}</strong></div>
              {order.itemType === 'SUBSCRIPTION' && <Link className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-card px-4 text-sm font-semibold text-primary transition-colors hover:border-primary/40 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto lg:w-full" href={`/recruiter/billing/result?orderId=${order.orderId}`}>Xem giao dịch<ArrowRight size={16} aria-hidden="true" /></Link>}
            </div>
          </article></li>;
        })}</ul>
        {query.data.meta.totalPages > 1 && <Pagination className="pt-2" page={page} totalPages={query.data.meta.totalPages} disabled={query.isFetching} onPageChange={value => go(value)} />}
      </>}
    </section>
  </ServiceFrame>;
}
