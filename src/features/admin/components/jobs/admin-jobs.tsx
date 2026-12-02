'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations, useFormatter } from 'next-intl';
import { BriefcaseBusiness, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { adminKeys } from '@/features/admin/query-keys';
import { getAdminJobsPage, type JobListFilters } from '@/features/admin/services/jobs';
import { jobStatuses } from '@/features/admin/schemas/jobs';
import { getManagedCompanies } from '@/features/admin/services/companies';
import { useAdminJobsNotice } from '@/features/admin/jobs-ui-store';
import { JobState, AdminJobBadge } from '@/features/admin/components/jobs/jobs-shared';
export function AdminJobs() {
  const t = useTranslations('AdminJobs'); const a = useTranslations('Admin'); const f = useFormatter();
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [search, setSearch] = useState(''); const [companyId, setCompanyId] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const timer = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 300); return () => clearTimeout(timer); }, [search]);
  const filters: JobListFilters = { ...(includeDeleted ? { includeDeleted: true } : {}), page, pageSize: 10, ...(debounced ? { q: debounced } : {}), ...(companyId ? { companyId } : {}), ...(status ? { status: status as JobListFilters['status'] } : {}) };
  const query = useQuery({ queryKey: [...adminKeys.jobs, filters], queryFn: ({ signal }) => getAdminJobsPage(filters, signal), retry: false });
  const companyQuery = useQuery({ queryKey: adminKeys.companies, queryFn: ({ signal }) => getManagedCompanies(signal), retry: false });
  const companies = companyQuery.data ?? [];
  const notice = useAdminJobsNotice(s => s.deleted); const setNotice = useAdminJobsNotice(s => s.setDeleted);
  const items = query.data?.items ?? [], total = query.data?.meta.totalItems ?? 0, pages = Math.max(1, query.data?.meta.totalPages ?? 1), current = page;
  return <div className="admin-users-page"><div className="admin-users-heading"><div><h1>{t('title')}</h1><p>{t('subtitle')}</p></div><Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />{a('refresh')}</Button></div>
    {notice && <div className="admin-user-notice" role="status"><span>{t('deleteSuccess')}</span><Button variant="ghost" size="icon" aria-label={t('closeNotice')} onClick={() => setNotice(false)}><X size={17} /></Button></div>}
    <div className="admin-user-summary"><BriefcaseBusiness size={20} /><span>{t('total')}</span><strong>{query.isPending || query.isError ? '—' : f.number(total)}</strong></div>
    <div className="admin-user-filters"><label className="admin-user-search" htmlFor="admin-job-search"><span>{t('search')}</span><Input id="admin-job-search" type="search" autoComplete="off" placeholder={t('searchPlaceholder')} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label><label htmlFor="admin-job-company"><span>{t('company')}</span><select id="admin-job-company" aria-label={t('company')} value={companyId} onChange={e => { setCompanyId(e.target.value); setPage(1); }}><option value="">{t('allCompanies')}</option>{companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label><label htmlFor="admin-job-status"><span>{t('status')}</span><select id="admin-job-status" aria-label={t('status')} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">{t('allStatuses')}</option>{jobStatuses.map(value => <option key={value} value={value}>{t(`statuses.${value}`)}</option>)}</select></label><Checkbox className="admin-content-check" label={t('includeDeleted')} checked={includeDeleted} onCheckedChange={value => { setIncludeDeleted(value === true); setPage(1); }} /><Button variant="ghost" onClick={() => { setIncludeDeleted(false); setSearch(''); setCompanyId(''); setStatus(''); setPage(1); }}>{t('clear')}</Button></div>
    <JobState pending={companyQuery.isPending} error={companyQuery.error} retry={companyQuery.refetch} /><JobState pending={query.isPending} error={query.error} retry={query.refetch} />
    {!query.isPending && !query.error && (items.length ? <><div className="admin-table-scroll"><table className="admin-jobs-table"><thead><tr>{(['jobTitle', 'company', 'location', 'status', 'created', 'actions'] as const).map(key => <th scope="col" key={key}>{t(key)}</th>)}</tr></thead><tbody>{items.map(job => <tr key={job.id}><td><Link className="admin-user-name" href={`/admin/jobs/${job.id}`}>{job.title}</Link></td><td>{job.company.name}</td><td>{job.location.city}</td><td><AdminJobBadge status={job.status} deleted={job.isDeleted} /></td><td>{job.createdAt ? f.dateTime(new Date(job.createdAt), { day: '2-digit', month: '2-digit', year: 'numeric' }) : t('noValue')}</td><td><Link className="admin-text-link" href={`/admin/jobs/${job.id}`}>{t('view')}</Link></td></tr>)}</tbody></table></div><div className="admin-user-pagination"><span>{t('count', { count: total })}</span><Button variant="outline" disabled={current <= 1 || query.isFetching} onClick={() => setPage(current - 1)}>{t('previous')}</Button><span>{t('page', { page: current, pages })}</span><Button variant="outline" disabled={current >= pages || query.isFetching} onClick={() => setPage(current + 1)}>{t('next')}</Button></div></> : <div className="admin-state"><p>{t('empty')}</p>{total > 0 && <p>{t('emptyHint')}</p>}</div>)}
  </div>;
}
