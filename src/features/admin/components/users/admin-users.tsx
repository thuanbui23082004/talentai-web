'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations, useFormatter } from 'next-intl';
import { UsersRound, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminKeys } from '@/features/admin/query-keys';
import { getManagedUsersPage, type UserListFilters } from '@/features/admin/services/users';
import { UsersState, UserStatus } from '@/features/admin/components/users/users-shared';

export function AdminUsers() {
  const t = useTranslations('AdminUsers'); const a = useTranslations('Admin'); const f = useFormatter();
  const [search, setSearch] = useState(''); const [role, setRole] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const timer = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 300); return () => clearTimeout(timer); }, [search]);
  const filters: UserListFilters = { page, pageSize: 10, ...(debounced ? { q: debounced } : {}), ...(role ? { role: role as UserListFilters['role'] } : {}), ...(status ? { status: status as UserListFilters['status'] } : {}) };
  const invalidSearch = debounced.length === 1 || debounced.length > 100;
  const query = useQuery({ queryKey: [...adminKeys.users, filters], queryFn: ({ signal }) => getManagedUsersPage(filters, signal), enabled: !invalidSearch, retry: false });
  const items = query.data?.items ?? [], total = query.data?.meta.totalItems ?? 0, pages = Math.max(1, query.data?.meta.totalPages ?? 1), current = page;
  return <div className="admin-users-page"><div className="admin-users-heading"><div><h1>{t('title')}</h1><p>{t('subtitle')}</p></div><Button variant="outline" disabled={query.isFetching || invalidSearch} onClick={() => void query.refetch()}><RefreshCw size={16} />{a('refresh')}</Button></div>
    <div className="admin-user-summary"><UsersRound size={20} /><span>{t('total')}</span><strong>{query.isPending || query.isError || invalidSearch ? '—' : f.number(total)}</strong></div>
    <div className="admin-user-filters"><label className="admin-user-search" htmlFor="admin-user-search"><span>{t('search')}</span><Input id="admin-user-search" type="search" autoComplete="off" placeholder={t('searchPlaceholder')} value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label><label htmlFor="admin-user-role">{t('role')}<select aria-label={t('role')} id="admin-user-role" value={role} onChange={event => { setRole(event.target.value); setPage(1); }}><option value="">{t('allRoles')}</option><option value="candidate">{t('candidate')}</option><option value="recruiter">{t('recruiter')}</option><option value="admin">{t('admin')}</option></select></label><label htmlFor="admin-user-status">{t('status')}<select aria-label={t('status')} id="admin-user-status" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">{t('allStatuses')}</option><option value="active">{t('active')}</option><option value="locked">{t('locked')}</option><option value="deleted">{t('deleted')}</option></select></label><Button variant="ghost" onClick={() => { setSearch(''); setRole(''); setStatus(''); setPage(1); }}>{t('clear')}</Button></div>
    {invalidSearch && <p role="status" className="admin-error">{t('searchValidation')}</p>}
    <UsersState pending={query.isPending && !invalidSearch} error={query.error} retry={query.refetch} />
    {!query.isPending && !query.error && !invalidSearch && (items.length ? <><div className="admin-table-scroll"><table className="admin-users-table"><thead><tr>{(['name', 'email', 'role', 'status', 'created', 'actions'] as const).map(key => <th key={key} scope="col">{t(key)}</th>)}</tr></thead><tbody>{items.map(user => <tr key={user.id}><td><Link className="admin-user-name" href={`/admin/users/${user.id}`}>{user.fullName}</Link></td><td>{user.email}</td><td>{(user.roles ?? [user.role]).map(role => t(role)).join(', ')}</td><td><UserStatus status={user.status} /></td><td>{f.dateTime(new Date(user.createdAt), { day: '2-digit', month: '2-digit', year: 'numeric' })}</td><td><Link className="admin-text-link" href={`/admin/users/${user.id}`}>{t('view')}</Link></td></tr>)}</tbody></table></div><div className="admin-user-pagination"><span>{t('count', { count: total })}</span><Button variant="outline" disabled={current <= 1 || query.isFetching} onClick={() => setPage(current - 1)}>{t('previous')}</Button><span>{t('page', { page: current, pages })}</span><Button variant="outline" disabled={current >= pages || query.isFetching} onClick={() => setPage(current + 1)}>{t('next')}</Button></div></> : <div className="admin-state"><p>{t('empty')}</p>{total > 0 && <p>{t('emptyHint')}</p>}</div>)}
  </div>;
}
