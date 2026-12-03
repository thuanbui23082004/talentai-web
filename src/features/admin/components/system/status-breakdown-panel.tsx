'use client';
import { UsersRound, Building2, BriefcaseBusiness, ChevronDown, type LucideIcon } from 'lucide-react';
import { useFormatter } from 'next-intl';
import type { useAdminStatistics } from '@/features/admin/hooks/use-admin-statistics';
import { ContentState } from '../content/content-shared';

type MetricRow = readonly [string, number | undefined];
type SnapshotQuery = ReturnType<typeof useAdminStatistics>['breakdown'];

function SummaryCard({ title, value, Icon, rows, extraRows, hint, available }: {
  title: string; value?: number; Icon: LucideIcon; rows: MetricRow[]; extraRows: MetricRow[]; hint: string; available: boolean;
}) {
  const f = useFormatter();
  const number = (count: number | undefined) => count === undefined ? '—' : f.number(count);
  const list = (items: MetricRow[]) => <dl>{items.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{number(count)}</dd></div>)}</dl>;
  return <article className="admin-statistics-card admin-statistics-summary-card" aria-label={title}>
    <div><Icon size={20} aria-hidden="true" /><span>{title}</span></div>
    <strong>{number(value)}</strong>
    {available ? <>
      <p className="admin-statistics-group-label">{hint}</p>
      {list(rows)}
      <details className="admin-statistics-card-details">
        <summary>Chi tiết trạng thái<ChevronDown size={16} aria-hidden="true" /></summary>
        {list(extraRows)}
      </details>
    </> : <p role="status" className="admin-content-muted">Chưa thể tải số liệu. Vui lòng thử lại.</p>}
  </article>;
}

export function StatusBreakdownPanel({ query }: { query: SnapshotQuery }) {
  const f = useFormatter(), data = query.data;
  const users = data?.users, companies = data?.companies, jobs = data?.jobs;
  const number = (count: number | undefined) => count === undefined ? '—' : f.number(count);
  const financeRows: MetricRow[] = [
    ['Chờ thanh toán', data?.finance?.pendingOrders], ['Đã hủy', data?.finance?.cancelledOrders], ['Thất bại', data?.finance?.failedOrders],
  ];
  return <>
    <section aria-labelledby="status-breakdown-title">
      <div className="admin-users-heading"><div><h2 id="status-breakdown-title">Tổng quan hiện tại</h2><p className="admin-content-muted">Số liệu hiện tại của nền tảng, không áp dụng bộ lọc thời gian bên dưới.</p></div></div>
      <ContentState pending={query.isPending} error={query.error} retry={query.refetch} />
      {data && !query.error && <>
        <div className="admin-statistics-snapshot">
          <SummaryCard title="Tổng tài khoản" value={users?.total} Icon={UsersRound} available={!!users} hint="Phân bố vai trò"
            rows={[["Ứng viên", users?.candidates], ["Nhà tuyển dụng", users?.recruiters], ["Quản trị viên", users?.admins]]}
            extraRows={[["Đang hoạt động", users?.active], ["Đang bị khóa", users?.locked], ["Đã vô hiệu hóa", users?.disabled]]} />
          <SummaryCard title="Tổng doanh nghiệp" value={companies?.total} Icon={Building2} available={!!companies} hint="Trạng thái doanh nghiệp"
            rows={[["Đã xác minh", companies?.verified], ["Chờ xác minh", companies?.pending], ["Đang đình chỉ", companies?.suspended]]}
            extraRows={[["Từ chối xác minh", companies?.rejected], ["Chưa gửi xác minh", companies?.unverified]]} />
          <SummaryCard title="Tổng tin chưa xóa mềm" value={jobs?.total} Icon={BriefcaseBusiness} available={!!jobs} hint="Trạng thái tin tuyển dụng"
            rows={[["Đang hoạt động", jobs?.byStatus.ACTIVE], ["Chờ kiểm duyệt", jobs?.byStatus.PENDING_REVIEW], ["Đã ẩn", jobs?.byStatus.HIDDEN]]}
            extraRows={[["Bản nháp", jobs?.byStatus.DRAFT], ["Đã từ chối", jobs?.byStatus.REJECTED], ["Tạm dừng", jobs?.byStatus.PAUSED], ["Đã đóng", jobs?.byStatus.CLOSED], ["Hết hạn", jobs?.byStatus.EXPIRED], ["Đã xóa mềm", jobs?.softDeleted], ["Gồm cả tin đã xóa mềm", jobs?.includingDeleted]]} />
        </div>
        <p className="admin-statistics-snapshot-note">Cập nhật lúc {f.dateTime(new Date(data.collectedAt), { dateStyle: 'medium', timeStyle: 'short' })}. Một tài khoản có thể có nhiều vai trò. Trạng thái tin theo dữ liệu lưu trữ.</p>
      </>}
    </section>
    {data && !query.error && <>
      <section className="admin-statistics-section" aria-labelledby="statistics-company-industries">
        <details className="admin-statistics-industry-details">
          <summary><h2 id="statistics-company-industries"><span>Doanh nghiệp theo ngành nghề</span><ChevronDown size={20} aria-hidden="true" /></h2></summary>
          <div className="admin-statistics-industry-content">
        <p className="admin-content-muted">Số doanh nghiệp liên kết với từng ngành nghề.</p>
        {data.industries ? data.industries.length ? <div className="admin-table-scroll admin-statistics-industry-table" tabIndex={0} role="region" aria-label="Số doanh nghiệp theo ngành nghề"><table className="admin-users-table"><thead><tr><th scope="col">Ngành nghề</th><th scope="col">Doanh nghiệp liên kết</th></tr></thead><tbody>{data.industries.map(row => <tr key={row.id}><td>{row.name}</td><td>{number(row.companyCount)}</td></tr>)}</tbody></table></div> : <p className="admin-state">Chưa có ngành nghề.</p> : <p role="status" className="admin-state">Chưa thể tải số liệu doanh nghiệp theo ngành.</p>}
          </div>
        </details>
      </section>
      <section className="admin-statistics-section" aria-labelledby="statistics-finance">
        <h2 id="statistics-finance">Thống kê tài chính</h2>
        <p className="admin-content-muted">Theo dõi đơn chờ thanh toán, đã hủy và thanh toán thất bại.</p>
        {data.finance ? <dl className="admin-statistics-finance">{financeRows.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{number(count)}</dd></div>)}</dl> : <p role="status" className="admin-state">Chưa thể tải số liệu tài chính.</p>}
      </section>
    </>}
  </>;
}
