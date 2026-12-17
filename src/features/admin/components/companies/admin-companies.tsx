'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslations, useFormatter } from 'next-intl';
import { Building2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminKeys } from '@/features/admin/query-keys';
import { getCompanyPage } from '@/features/admin/services/companies';
import { companyStatuses } from '@/features/admin/schemas/companies';
import { CompanyState, CompanyBadge } from '@/features/admin/components/companies/companies-shared';
export function AdminCompanies() {
  const t = useTranslations('AdminCompanies'); const a = useTranslations('Admin'); const f = useFormatter();
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [q, setQuery] = useState(search.trim());
  const [status, setStatus] = useState(params.get('verificationStatus') ?? '');
  const [page, setPage] = useState(Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1));
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search, q]);
  const verificationStatus = companyStatuses.find(value => value === status);
  const filters = { q: q || undefined, verificationStatus, page, pageSize: 10 };
  const query = useQuery({
    queryKey: adminKeys.companyPage(filters), queryFn: ({ signal }) => getCompanyPage(filters, signal),
    placeholderData: keepPreviousData, retry: false,
  });
  const items = query.data?.items ?? [];
  const total = query.data?.meta.totalItems ?? 0;
  const pages = Math.max(1, query.data?.meta.totalPages ?? 1);
  const current = query.data?.meta.page ?? page;
  const filtered = !!(q || verificationStatus);
  useEffect(() => {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries({ q, verificationStatus, page: page > 1 ? String(page) : '' })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== window.location.href) window.history.replaceState(null, '', url);
  }, [q, verificationStatus, page]);
  return <div className="admin-users-page"><div className="admin-users-heading"><div><h1>{t('title')}</h1><p>{t('subtitle')}</p></div><Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />{a('refresh')}</Button></div>
    <div className="admin-user-summary"><Building2 size={20} /><span>{t('total')}</span><strong>{query.isPending || query.isError ? '—' : f.number(total)}</strong></div>
    <div className="admin-user-filters"><label className="admin-user-search" htmlFor="admin-company-search"><span>{t('search')}</span><Input id="admin-company-search" type="search" autoComplete="off" placeholder={t('searchPlaceholder')} value={search} onChange={e => { setSearch(e.target.value); }} /></label><label htmlFor="admin-company-status"><span>{t('status')}</span><select id="admin-company-status" aria-label={t('status')} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">{t('allStatuses')}</option>{companyStatuses.map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label><Button variant="ghost" onClick={() => { setSearch(''); setQuery(''); setStatus(''); setPage(1); }}>{t('clear')}</Button></div>
    <CompanyState pending={query.isPending} error={query.error} retry={query.refetch} />
    {!query.isPending && !query.error && (items.length ? <><div className="admin-table-scroll" aria-busy={query.isFetching}><table className="admin-companies-table"><thead><tr>{(['name', 'ownerColumn', 'taxCode', 'city', 'status', 'created', 'actions'] as const).map(key => <th scope="col" key={key}>{t(key)}</th>)}</tr></thead><tbody>{items.map(company => <tr key={company.id}><td><Link className="admin-user-name" prefetch={false} href={`/admin/companies/${company.id}`}>{company.name}</Link></td>
      <td>{company.owner?.id ? (
        <Link className="admin-text-link" prefetch={false} href={`/admin/users/${company.owner.id}`}
          aria-label={t('viewOwner', { name: company.name })} title={company.owner.id}>
          {company.owner.fullName || company.owner.email || t('viewAccount')}
        </Link>
      ) : t('noValue')}</td>
      <td>{company.taxCode || t('noValue')}</td><td>{company.city || t('noValue')}</td><td><CompanyBadge status={company.verificationStatus} /></td><td>{f.dateTime(new Date(company.createdAt), { day: '2-digit', month: '2-digit', year: 'numeric' })}</td><td><Link className="admin-text-link" prefetch={false} href={`/admin/companies/${company.id}`}>{t('view')}</Link></td></tr>)}</tbody></table></div><div className="admin-user-pagination"><span>{t('count', { count: total })}</span><Button variant="outline" disabled={query.isFetching || current === 1} onClick={() => setPage(current - 1)}>{t('previous')}</Button><span>{t('page', { page: current, pages })}</span><Button variant="outline" disabled={query.isFetching || current >= pages} onClick={() => setPage(current + 1)}>{t('next')}</Button></div></> : <div className="admin-state"><p>{t(filtered ? 'empty' : 'noCompanies')}</p>{filtered && <p>{t('emptyHint')}</p>}</div>)}
  </div>;
}
