'use client';
import { useQuery } from '@tanstack/react-query';
import { useFormatter } from 'next-intl';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { adminKeys } from '@/features/admin/query-keys';
import { getHealthSnapshot } from '@/features/admin/services/expansion';
import { ContentState } from '../content/content-shared';
const labels = { UP: 'Đang hoạt động', DOWN: 'Không hoạt động', UNKNOWN: 'Chưa xác định', UNAVAILABLE: 'Không truy cập được nguồn' };
export function GatewayHealthPanel() {
  const f = useFormatter();
  const query = useQuery({ queryKey: adminKeys.monitoringHealth, queryFn: ({ signal }) => getHealthSnapshot(signal), retry: false, staleTime: 15000, refetchOnWindowFocus: false });
  const rows = query.data?.services ?? [];
  const up = rows.filter(row => row.status === 'UP').length, down = rows.filter(row => row.status === 'DOWN').length;
  return <section className="admin-statistics-section" aria-labelledby="gateway-health-title">
    <div className="admin-users-heading"><h2 id="gateway-health-title">Trạng thái kết nối thực tế</h2><Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />Kiểm tra lại</Button></div>
    <p className="admin-content-muted">Theo dõi kết nối API Gateway và Redis tại thời điểm kiểm tra.</p>
    <ContentState pending={query.isPending} error={query.error} retry={query.refetch} />
    {query.data && !query.error && <>
      <p aria-live="polite">Đã kiểm tra {f.number(rows.length)} nguồn · UP {f.number(up)} · DOWN {f.number(down)} · UNKNOWN/UNAVAILABLE {f.number(rows.length - up - down)}</p>
      <div className="admin-table-scroll"><table className="admin-users-table"><thead><tr>{['Nguồn', 'Trạng thái', 'Thời gian phản hồi', 'Kiểm tra lúc'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id}><td>{row.name}</td><td><span className={`admin-badge${row.status === 'DOWN' || row.status === 'UNAVAILABLE' ? ' failed' : ''}`}>{row.status} · {labels[row.status]}</span></td><td>{row.responseTimeMs === undefined ? 'Chưa có phép đo riêng' : `${f.number(row.responseTimeMs)} ms`}</td><td>{f.dateTime(new Date(row.checkedAt), { dateStyle: 'short', timeStyle: 'medium' })}</td></tr>)}</tbody></table></div>
    </>}
  </section>;
}
