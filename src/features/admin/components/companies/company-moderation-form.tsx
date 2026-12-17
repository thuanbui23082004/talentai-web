'use client';
import { ActionFeedback } from "@/components/shared/action-feedback";

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { adminKeys } from '@/features/admin/query-keys';
import { moderateCompany } from '@/features/admin/services/companies';
import { companyReasonSchema, type CompanyAction, type ManagedCompany } from '@/features/admin/schemas/companies';
export function CompanyModerationForm({ company, action, close, saved }: { company: ManagedCompany; action: CompanyAction; close: () => void; saved: () => void }) {
  const acceptsReason = action === 'suspend' || action === 'restore' || company.supportsModerationNotes !== false;
  const validation = action === 'suspend' || action === 'restore' ? companyReasonSchema.extend({ reason: companyReasonSchema.shape.reason.min(5, 'reasonRequired').max(500, 'reasonLength') }) : companyReasonSchema;
  const t = useTranslations('AdminCompanies'); const cache = useQueryClient(); const [reason, setReason] = useState<string | null>(!acceptsReason ? '' : null);
  const form = useForm<z.infer<typeof companyReasonSchema>>({ resolver: zodResolver(validation), mode: 'onChange', defaultValues: { reason: '' } });
  const mutation = useMutation({ mutationFn: (content: string) => moderateCompany(company.id, action, acceptsReason ? content : undefined, company.taxCode), onSuccess: result => {
    // Suspend/restore return the public company fields, without the admin-only owner ID.
    cache.setQueryData(adminKeys.company(company.id), { ...result, owner: result.owner ?? company.owner });
    saved();
    close();
    // Finish this action before refreshing other views. A later form may already be open.
    for (const queryKey of [adminKeys.companies, adminKeys.jobs, ['admin', 'overview'], ['admin', 'logs'], adminKeys.activityLogs]) {
      void cache.invalidateQueries({ queryKey });
    }
  } });
  const error = mutation.error;
  return <section className="admin-access-panel" aria-label={t(action)}><h2>{t(reason === null ? action : 'confirmTitle')}</h2><p>{t(reason === null ? `${action}Hint` : 'confirmHint')}</p>
    {!acceptsReason && action === 'reject' && <p className="admin-muted">Lý do từ chối chỉ được lưu khi xử lý từng tài liệu.</p>}
    {reason === null ? <form noValidate onSubmit={form.handleSubmit(values => setReason(values.reason))}><label htmlFor="admin-company-reason">{t('note')}</label><Textarea id="admin-company-reason" {...form.register('reason')} rows={4} placeholder={t('notePlaceholder')} aria-invalid={!!form.formState.errors.reason} aria-describedby={form.formState.errors.reason ? 'company-reason-error' : undefined} />{form.formState.errors.reason && <p id="company-reason-error" className="admin-error" role="alert">{t(form.formState.errors.reason.message === 'reasonLength' ? 'reasonLength' : 'reasonRequired')}</p>}<div className="admin-access-buttons"><Button type="button" variant="outline" onClick={close}>{t('cancel')}</Button><Button type="submit">{t('continue')}</Button></div></form> : <><dl className="admin-confirm-details"><div><dt>{t('name')}</dt><dd>{company.name}</dd></div><div><dt>{t('taxCode')}</dt><dd>{company.taxCode || t('noValue')}</dd></div><div><dt>{t('actions')}</dt><dd>{t(action)}</dd></div>{acceptsReason && <div><dt>{t('note')}</dt><dd>{reason}</dd></div>}</dl>
      {error && <ActionFeedback variant="error" title={t(error instanceof ApiError && error.status === 403 ? 'forbidden' : error instanceof ApiError && [409, 422].includes(error.status ?? 0) ? 'invalidState' : 'updateFailed')} />}
      <div className="admin-access-buttons">{acceptsReason && <Button variant="ghost" disabled={mutation.isPending} onClick={() => { setReason(null); mutation.reset(); }}>{t('edit')}</Button>}<Button variant="outline" disabled={mutation.isPending} onClick={close}>{t('cancel')}</Button><Button disabled={mutation.isPending} onClick={() => mutation.mutate(reason)}>{t(mutation.isPending ? 'saving' : 'confirm')}</Button></div></>}
  </section>;
}
