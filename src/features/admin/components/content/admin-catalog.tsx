'use client';
import { ActionFeedback } from "@/components/shared/action-feedback";

import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AdministrativeLocationPanel, CatalogDetailPanel } from './catalog-read-panels';
import { Plus, RefreshCw, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { ApiError } from '@/lib/api';
import { catalogTypes, catalogInputSchema, type CatalogType, type CatalogItem } from '@/features/admin/schemas/content';
import { getCatalog, saveCatalog, deleteCatalog } from '@/features/admin/services/content';
import { getCatalogItem } from '@/features/admin/services/expansion';
import { ContentState, ContentPagination } from '@/features/admin/components/content/content-shared';
import { useAdminIntegration } from '@/features/admin/hooks/use-admin-integration';
import { adminKeys } from '@/features/admin/query-keys';

export function AdminCatalog() {
  const t = useTranslations('AdminContent'), cache = useQueryClient();
  const [type, setType] = useState<CatalogType>('industries'), [search, setSearch] = useState(''), [status, setStatus] = useState(''), [industryFilter, setIndustryFilter] = useState(''), [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CatalogItem | 'new' | null>(null), [deleting, setDeleting] = useState<CatalogItem | null>(null), [notice, setNotice] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const integration = useAdminIntegration();
  const capability = integration.data?.catalog.find(item => item.type === type);
  const showStatusAndUsage = type !== 'skills' && type !== 'locations';
  const query = useQuery({ queryKey: adminKeys.catalog(type), queryFn: ({ signal }) => getCatalog(type, signal), retry: false });
  const industryQuery = useQuery({ queryKey: adminKeys.catalog('industries'), queryFn: ({ signal }) => getCatalog('industries', signal), enabled: type === 'positions', retry: false });
  const removing = useRef(false);
  const remove = useMutation({ retry: false, mutationFn: (item: CatalogItem) => deleteCatalog(type, item.id), onSuccess: async () => { setDeleting(null); setNotice(t('deleted')); await cache.invalidateQueries({ queryKey: ['admin'] }); } });
  const rows = (query.data ?? []).filter(item => item.name.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')) && (!status || String(item.isActive) === status) && (!industryFilter || type !== 'positions' || item.industryId === industryFilter));
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)));
  function switchType(value: CatalogType) { if (remove.isPending) return; setType(value); setDetailId(null); setEditing(null); setDeleting(null); setNotice(''); remove.reset(); setSearch(''); setStatus(''); setIndustryFilter(''); setPage(1); }
  return <div className="admin-users-page"><div className="admin-users-heading"><div><h1>{t('catalog')}</h1><p>{t('catalogHint')}</p></div><div className="admin-access-buttons"><Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} />{t('refresh')}</Button><Button disabled={remove.isPending || !capability?.writable || query.isError} onClick={() => { setEditing('new'); setDeleting(null); setNotice(''); }}><Plus size={16} />{t('add')}</Button></div></div>
    <div className="admin-section-tabs" role="group" aria-label={t('catalog')}>{catalogTypes.map(key => <Button key={key} variant="ghost" aria-pressed={type === key} className={type === key ? 'selected' : ''} disabled={remove.isPending} onClick={() => switchType(key)}>{t(key)}</Button>)}</div>
    {type === 'locations' && <details className="admin-location-reference"><summary><span>Tra cứu địa giới hành chính</span><ChevronDown size={18} aria-hidden="true" /></summary><AdministrativeLocationPanel /></details>}
    {detailId && <CatalogDetailPanel type={type} id={detailId} onClose={() => setDetailId(null)} />}
    {notice && <ActionFeedback title={notice} />}
    {editing && <CatalogForm key={`${type}-${editing === 'new' ? 'new' : editing.id}`} type={type} item={editing === 'new' ? undefined : editing} items={query.data ?? []} close={() => setEditing(null)} saved={() => { setEditing(null); setNotice(t('saved')); }} />}
    {deleting && <CatalogDelete type={type} item={deleting} pending={remove.isPending} error={remove.error} close={() => { setDeleting(null); remove.reset(); }} confirm={async () => { if (removing.current) return; removing.current = true; try { await remove.mutateAsync(deleting); } catch { /* Display the server error; never retry a write. */ } finally { removing.current = false; } }} />}
    <div className="admin-user-filters"><label className="admin-user-search">{t('search')}<Input type="search" aria-label={t('search')} value={search} placeholder={t('searchHint')} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>{type === 'positions' && <label htmlFor="catalog-industry-filter">{t('industry')}<select id="catalog-industry-filter" value={industryFilter} onChange={event => { setIndustryFilter(event.target.value); setPage(1); }}><option value="">{t('all')}</option>{industryQuery.data?.map(industry => <option key={industry.id} value={industry.id}>{industry.name}</option>)}</select></label>}{capability?.status && <label>{t('status')}<select aria-label={t('status')} value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">{t('all')}</option><option value="true">{t('active')}</option><option value="false">{t('inactive')}</option></select></label>}</div>
    <ContentState pending={query.isPending || (type === 'positions' && industryQuery.isPending)} error={query.error ?? (type === 'positions' ? industryQuery.error : null)} retry={() => { void query.refetch(); if (type === 'positions') void industryQuery.refetch(); }} />
    {!query.isPending && !query.error && (type !== 'positions' || industryQuery.isSuccess) && <>{rows.length ? <div className="admin-table-scroll"><table aria-label="Danh sách danh mục" className="admin-users-table admin-catalog-table"><thead><tr>{['name', ...(type === 'positions' ? ['industry'] : []), ...(showStatusAndUsage ? ['status', 'usage'] : []), 'actions'].map(key => <th key={key} scope="col">{t(key)}</th>)}</tr></thead><tbody>{rows.slice((current - 1) * 10, current * 10).map(item => <tr key={item.id}><td><strong>{item.name}</strong>{type === 'locations' && item.region && <small className="admin-content-aliases">{item.region}</small>}{Boolean(item.description) && <small className="admin-content-aliases">{item.description}</small>}{Boolean(item.aliases?.length) && <small className="admin-content-aliases">{item.aliases?.join(', ')}</small>}</td>{type === 'positions' && <td>{item.industryId ? industryQuery.data?.find(row => row.id === item.industryId)?.name ?? item.industryName ?? t('none') : t('none')}</td>}{showStatusAndUsage && <><td><span className={capability?.status ? `admin-badge${item.isActive ? '' : ' failed'}` : 'admin-content-muted'}>{capability?.status ? t(item.isActive ? 'active' : 'inactive') : '—'}</span></td><td>{item.usageCount ?? '—'}</td></>}<td><div className="admin-access-buttons"><Button variant="ghost" aria-haspopup="dialog" onClick={() => setDetailId(item.id)}>Xem chi tiết</Button><Button variant="ghost" disabled={remove.isPending || !capability?.writable} onClick={() => { setNotice(''); setEditing(item); setDeleting(null); }}>{t('edit')}</Button><Button variant="ghost" disabled={remove.isPending || !capability?.writable} onClick={() => { setNotice(''); setDeleting(item); setEditing(null); remove.reset(); }}>{t('remove')}</Button></div></td></tr>)}</tbody></table></div> : <div className="admin-state">{t('empty')}</div>}<ContentPagination count={rows.length} page={current} setPage={setPage} /></>}
  </div>;
}
function CatalogForm({ type, item, close, saved }: { type: CatalogType; item?: CatalogItem; items: CatalogItem[]; close: () => void; saved: () => void }) {
  const t = useTranslations('AdminContent'), cache = useQueryClient();
  const integration = useAdminIntegration();
  const capability = integration.data?.catalog.find(row => row.type === type);
  const submitting = useRef(false);
  const form = useForm<z.infer<typeof catalogInputSchema>>({ resolver: zodResolver(catalogInputSchema), defaultValues: { name: item?.name ?? '', region: type === 'locations' ? item?.region ?? '' : undefined, description: item?.description ?? '', isActive: item?.isActive ?? true, parentId: type === 'locations' ? item?.parentId : undefined, industryId: type === 'positions' ? item?.industryId : undefined, aliases: type === 'skills' ? undefined : item?.aliases } });
  const industries = useQuery({ queryKey: adminKeys.catalog('industries'), queryFn: ({ signal }) => getCatalog('industries', signal), enabled: type === 'positions', retry: false });
  const mutation = useMutation({ retry: false, mutationFn: (value: z.infer<typeof catalogInputSchema>) => saveCatalog(type, item?.id, value), onSuccess: async () => { await cache.invalidateQueries({ queryKey: ['admin'] }); saved(); } });
  async function submitForm(event: FormEvent<HTMLFormElement>) {
    if (submitting.current) { event.preventDefault(); return; }
    submitting.current = true;
    try { await form.handleSubmit(async value => { await mutation.mutateAsync(type === 'skills' ? { name: value.name, isActive: item?.isActive ?? true } : { ...value, parentId: undefined }); })(event); }
    catch { /* Keep validated inputs for correction. */ }
    finally { submitting.current = false; }
  }
  return <form className="admin-access-panel admin-content-form" aria-label={t(item ? 'edit' : 'add')} onSubmit={submitForm}>
    <h2>{t(item ? 'edit' : 'add')} · {t(type)}</h2><fieldset disabled={mutation.isPending || !capability?.writable}>
      <label>{type === 'skills' ? t('skillName') : t('name')}<Input autoFocus maxLength={type === 'locations' ? 255 : type === 'positions' || type === 'skills' ? 100 : 150} aria-invalid={Boolean(form.formState.errors.name)} {...form.register('name')} /></label>{form.formState.errors.name && <p className="admin-error" role="alert">{t('required')}</p>}
      {capability?.description && <label>{t('positionDescription')}<Textarea maxLength={1000} aria-invalid={Boolean(form.formState.errors.description)} {...form.register('description')} /></label>}
      {type === 'locations' && <><label htmlFor="catalog-location-region">Vùng (không bắt buộc)<Input id="catalog-location-region" maxLength={100} aria-invalid={Boolean(form.formState.errors.region)} {...form.register('region')} /></label>{form.formState.errors.region && <p role="alert" className="admin-error">Vùng tối đa 100 ký tự.</p>}</>}
      {type === 'positions' && <><label>{t('industry')}<select aria-label={t('industry')} {...form.register('industryId', { setValueAs: value => value || undefined })}><option value="">{t('none')}</option>{item?.industryId && !industries.data?.some(row => row.id === item.industryId) && <option value={item.industryId}>{item.industryName ?? item.industryId}</option>}{industries.data?.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label><ContentState pending={industries.isPending} error={industries.error} retry={industries.refetch} /></>}
      {capability?.status && <Controller control={form.control} name="isActive" render={({ field }) => <Checkbox className="admin-content-check" label={t('activeLabel')} checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />} />}
    </fieldset>{mutation.error && <ActionFeedback variant="error" title={t(mutation.error instanceof ApiError && [409, 422].includes(mutation.error.status ?? 0) ? 'conflict' : 'failed')} />}
    <div className="admin-access-buttons"><Button type="submit" disabled={mutation.isPending || !capability?.writable || (type === 'positions' && !industries.isSuccess)}>{t('save')}</Button><Button type="button" variant="outline" disabled={mutation.isPending} onClick={close}>{t('cancel')}</Button></div>
  </form>;
}

function CatalogDelete({ type, item, pending, error, close, confirm }: { type: CatalogType; item: CatalogItem; pending: boolean; error: unknown; close: () => void; confirm: () => Promise<void> }) {
  const t = useTranslations('AdminContent');
  const check = useQuery({ queryKey: adminKeys.catalogItem(type, item.id), queryFn: ({ signal }) => getCatalogItem(type, item.id, signal), enabled: type === 'locations', retry: false, staleTime: 0, refetchOnMount: 'always' });
  const blocked = type === 'locations' && (check.isFetching || check.isError || check.data?.usageCount === undefined || check.data.usageCount > 0);
  return <section className="admin-access-panel" aria-label={t('remove')}><h2>{t('confirmDelete', { name: item.name })}</h2><p>{t('deleteHint')}</p>
    {type === 'locations' && <><ContentState pending={check.isPending} error={check.error} retry={check.refetch} />{check.isSuccess && <p>{check.data.usageCount ? `Không thể xóa: ${check.data.usageCount} doanh nghiệp đang sử dụng địa điểm này.` : 'Chưa có doanh nghiệp sử dụng địa điểm này.'}</p>}</>}
    {Boolean(error) && <ActionFeedback variant="error" title={t(error instanceof ApiError && error.status === 409 ? 'inUse' : 'failed')} />}
    <div className="admin-access-buttons"><Button variant="destructive" disabled={pending || blocked} onClick={() => void confirm()}>{t('remove')}</Button><Button variant="outline" disabled={pending} onClick={close}>{t('cancel')}</Button></div>
  </section>;
}
