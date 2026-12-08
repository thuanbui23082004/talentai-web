'use client';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { deleteUserInputSchema, type ManagedUser } from '@/features/admin/schemas/users';
import { useDeleteAdminUser } from '@/features/admin/hooks/use-delete-admin-user';

function errorKey(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'SELF_ACTION_FORBIDDEN') return 'deleteSelf';
    if (error.code === 'LAST_ADMIN_FORBIDDEN') return 'deleteLastAdmin';
    if (error.code === 'ACCOUNT_ALREADY_DELETED') return 'deleteAlready';
    if (error.status === 401 || error.code === 'CSRF_TOKEN_INVALID') return 'deleteSession';
    if (error.status === 403) return 'permission';
    if (error.status === 404) return 'notFound';
    if (error.status === 422) return 'invalidState';
  }
  return 'deleteUnknown';
}

export function UserDeleteForm({ user, close, saved, refresh }: {
  user: ManagedUser; close: () => void; saved: () => void; refresh: () => Promise<ManagedUser>;
}) {
  const t = useTranslations('AdminUsers');
  const heading = useRef<HTMLHeadingElement>(null), submitting = useRef(false);
  const [reason, setReason] = useState<string | null>(null), [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const form = useForm<z.infer<typeof deleteUserInputSchema>>({
    resolver: zodResolver(deleteUserInputSchema), mode: 'onChange', defaultValues: { reason: '' },
  });
  const { setFocus } = form;
  const mutation = useDeleteAdminUser(user.id);
  const busy = mutation.isPending || checking;
  useEffect(() => { if (reason === null) setFocus('reason'); else heading.current?.focus(); }, [reason, setFocus]);

  async function submit() {
    if (reason === null || submitting.current || mutation.isError) return;
    submitting.current = true;
    try { await mutation.mutateAsync(reason); saved(); }
    catch { /* Preserve the confirmation and require a status check before another attempt. */ }
    finally { submitting.current = false; }
  }
  async function checkStatus() {
    if (checking) return;
    setChecking(true);
    setCheckFailed(false);
    try {
      const current = await refresh();
      if (current.status === 'deleted') close();
      else mutation.reset();
    } catch { setCheckFailed(true); }
    finally { setChecking(false); }
  }
  return <section className="admin-access-panel admin-delete-panel" aria-label={t('delete')} aria-busy={busy}>
    <h2 ref={heading} tabIndex={-1}>{t(reason === null ? 'delete' : 'deleteConfirmTitle')}</h2>
    <p>{t('deleteHint')}</p>
    {reason === null ? <form noValidate onSubmit={form.handleSubmit(values => setReason(values.reason))}>
      <label htmlFor="admin-delete-reason">{t('reason')}</label>
      <Textarea id="admin-delete-reason" rows={4} maxLength={500} required {...form.register('reason')}
        aria-invalid={!!form.formState.errors.reason} aria-describedby={form.formState.errors.reason ? 'admin-delete-reason-error' : undefined} />
      {form.formState.errors.reason && <p id="admin-delete-reason-error" className="admin-error" role="alert">{t(form.formState.errors.reason.message === 'reasonLength' ? 'reasonLength' : 'reasonRequired')}</p>}
      <div className="admin-access-buttons"><Button type="button" variant="outline" onClick={close}>{t('cancel')}</Button><Button type="submit">{t('continue')}</Button></div>
    </form> : <>
      <dl className="admin-confirm-details">
        <div><dt>{t('name')}</dt><dd>{user.fullName}</dd></div>
        <div><dt>{t('email')}</dt><dd>{user.email}</dd></div>
        <div><dt>{t('reason')}</dt><dd>{reason}</dd></div>
      </dl>
      {mutation.error && <div role="alert"><p className="admin-error">{t(checkFailed ? 'deleteCheckFailed' : errorKey(mutation.error))}</p>
        <Button variant="outline" disabled={busy} onClick={() => void checkStatus()}>{t(checking ? 'saving' : 'deleteRefresh')}</Button></div>}
      <div className="admin-access-buttons">
        <Button variant="ghost" disabled={busy || mutation.isError} onClick={() => setReason(null)}>{t('edit')}</Button>
        <Button variant="outline" disabled={busy} onClick={close}>{t('cancel')}</Button>
        <Button variant="destructive" disabled={busy || mutation.isError} onClick={() => void submit()}>{t(mutation.isPending ? 'saving' : 'confirmDelete')}</Button>
      </div>
    </>}
  </section>;
}
