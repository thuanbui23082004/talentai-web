'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminKeys } from '@/features/admin/query-keys';
import { getAdministrativeLocations, getCatalogItem } from '@/features/admin/services/expansion';
import { type CatalogType } from '@/features/admin/schemas/content';
import { type AdministrativeLocation } from '@/features/admin/schemas/expansion';
import { useAdminIntegration } from '@/features/admin/hooks/use-admin-integration';
import { ContentState, ContentPagination } from './content-shared';

export function AdministrativeLocationPanel() {
  const [parent, setParent] = useState<AdministrativeLocation | null>(null), [search, setSearch] = useState(''), [page, setPage] = useState(1);
  const query = useQuery({ queryKey: adminKeys.administrativeLocations(parent?.id), queryFn: ({ signal }) => getAdministrativeLocations(parent?.id, signal), retry: false, staleTime: 60000 });
  const rows = (query.data?.items ?? []).filter(row => (row.name + ' ' + row.code).toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')));
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)));
  function choose(value: AdministrativeLocation | null) { setParent(value); setSearch(''); setPage(1); }
  return <section className="admin-access-panel admin-location-hierarchy" aria-labelledby="administrative-locations-title">
    <div className="admin-users-heading"><h2 id="administrative-locations-title">Địa giới hành chính dùng cho tin tuyển dụng</h2><Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Làm mới địa giới</Button></div>
    <p className="admin-content-muted">Chọn tỉnh hoặc thành phố để xem các phường, xã trực thuộc.</p>
    <p aria-live="polite">{parent ? `Đang xem địa điểm trực thuộc: ${parent.name}` : 'Đang xem cấp gốc'}</p>
    {parent && <Button variant="ghost" onClick={() => choose(null)}>Về cấp gốc</Button>}
    <label>Tìm trong cấp đang xem<Input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
    <ContentState pending={query.isPending} error={query.error} retry={query.refetch} />
    {!query.isPending && !query.error && (rows.length ? <><div className="admin-table-scroll"><table aria-label="Địa giới hành chính" className="admin-users-table"><thead><tr>{['Mã địa giới', 'Tên', 'Cấp', 'Mã cha', 'Thao tác'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{rows.slice((current - 1) * 10, current * 10).map(row => <tr key={row.id}><td>{row.code}</td><td>{row.name}</td><td>{row.type === 'PROVINCE' ? 'Tỉnh / Thành phố' : 'Phường / Xã'}</td><td>{row.parentId ?? 'Cấp gốc'}</td><td>{row.type === 'PROVINCE' ? <Button variant="ghost" onClick={() => choose(row)}>Xem cấp con</Button> : 'Chỉ đọc'}</td></tr>)}</tbody></table></div><ContentPagination count={rows.length} page={current} setPage={setPage} /></> : <p className="admin-state">Không có địa điểm phù hợp trong cấp này.</p>)}
  </section>;
}

export function CatalogDetailPanel({ type, id, onClose }: { type: CatalogType; id: string; onClose: () => void }) {
  const t = useTranslations('AdminContent'), integration = useAdminIntegration();
  const capability = integration.data?.catalog.find(row => row.type === type);
  const query = useQuery({ queryKey: adminKeys.catalogItem(type, id), queryFn: ({ signal }) => getCatalogItem(type, id, signal), retry: false });
  const item = query.data;
  return <section className="admin-access-panel admin-catalog-read-detail" aria-label="Chi tiết danh mục"><div className="admin-users-heading"><h2>Chi tiết danh mục</h2><Button variant="ghost" onClick={onClose}>Đóng chi tiết</Button></div>
    <ContentState pending={query.isPending} error={query.error} retry={query.refetch} />
    {item && !query.error && <dl className="admin-user-fields"><div><dt>Mã</dt><dd>{item.id}</dd></div><div><dt>Tên</dt><dd>{item.name}</dd></div>
      {item.description !== undefined && <div><dt>Mô tả</dt><dd>{item.description || 'Chưa cung cấp'}</dd></div>}
      {item.industryName && <div><dt>Ngành nghề liên quan</dt><dd>{item.industryName}</dd></div>}
      {item.region && <div><dt>Vùng</dt><dd>{item.region}</dd></div>}
      {capability?.status && <div><dt>Trạng thái</dt><dd>{t(item.isActive ? 'active' : 'inactive')}</dd></div>}
      {item.usageCount !== undefined && <div><dt>{type === 'industries' ? 'Doanh nghiệp liên kết' : 'Lượt sử dụng'}</dt><dd>{item.usageCount}</dd></div>}
    </dl>}
  </section>;
}
