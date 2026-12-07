'use client';
import { ActionFeedback } from "@/components/shared/action-feedback";

import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { adminKeys } from '@/features/admin/query-keys';
import { userRolesInputSchema, type ManagedUser } from '@/features/admin/schemas/users';
import { updateUserRoles } from '@/features/admin/services/users';

type Input = z.infer<typeof userRolesInputSchema>;
const roles = ['candidate', 'recruiter', 'admin'] as const;
export function UserRolesForm({ user, close, saved }: { user: ManagedUser; close: () => void; saved: () => void }) {
  const t = useTranslations('AdminUsers'), cache = useQueryClient(), submitting = useRef(false);
  const [confirmed, setConfirmed] = useState<Input | null>(null);
  const form = useForm<Input>({ resolver: zodResolver(userRolesInputSchema), mode: 'onChange', defaultValues: { roles: user.roles ?? [user.role], reason: '' } });
  const mutation = useMutation({ retry: false, mutationFn: (input: Input) => updateUserRoles(user.id, input), onSuccess: async result => {
    cache.setQueryData(adminKeys.user(user.id), result);
    await Promise.all([cache.invalidateQueries({queryKey:adminKeys.users}), cache.invalidateQueries({queryKey:adminKeys.userActivity(user.id)}), cache.invalidateQueries({queryKey:adminKeys.activityLogs}), cache.invalidateQueries({queryKey:['admin','logs']}), cache.invalidateQueries({queryKey:['admin','overview']})]);
    saved(); close();
  }});
  async function submit() {
    if (!confirmed || submitting.current) return;
    submitting.current = true;
    try { await mutation.mutateAsync(confirmed); } catch { /* Keep the form and display the mutation error. */ } finally { submitting.current = false; }
  }
  return <section className="admin-access-panel admin-user-roles-form" aria-label={t('rolesTitle')}><h2>{t(confirmed ? 'confirmTitle' : 'rolesTitle')}</h2><p>{t('rolesHint')}</p>
    {!confirmed ? <form noValidate onSubmit={form.handleSubmit(setConfirmed)}>
      <fieldset><legend>{t('rolesAfter')}</legend><Controller control={form.control} name="roles" render={({field}) => <div className="admin-role-options">{roles.map(role => <Checkbox key={role} className="admin-content-check" label={t(role)} aria-label={t(role)} checked={field.value.includes(role)} onCheckedChange={checked => field.onChange(checked ? [...field.value,role] : field.value.filter(value => value !== role))} />)}</div>} /></fieldset>
      {form.formState.errors.roles && <p role="alert" className="admin-error">{form.formState.errors.roles.message}</p>}
      <label htmlFor="admin-roles-reason">{t('reason')}</label><Textarea id="admin-roles-reason" rows={4} maxLength={500} aria-invalid={!!form.formState.errors.reason} {...form.register('reason')} />
      {form.formState.errors.reason && <p role="alert" className="admin-error">{form.formState.errors.reason.message}</p>}
      <div className="admin-access-buttons"><Button type="button" variant="outline" onClick={close}>{t('cancel')}</Button><Button type="submit">{t('continue')}</Button></div>
    </form> : <><dl className="admin-confirm-details"><div><dt>{t('email')}</dt><dd>{user.email}</dd></div><div><dt>{t('rolesBefore')}</dt><dd>{(user.roles ?? [user.role]).map(role=>t(role)).join(', ')}</dd></div><div><dt>{t('rolesAfter')}</dt><dd>{confirmed.roles.map(role=>t(role)).join(', ')}</dd></div><div><dt>{t('reason')}</dt><dd>{confirmed.reason}</dd></div></dl>
      {mutation.error && <ActionFeedback variant="error" title={t(mutation.error instanceof ApiError && [401,403].includes(mutation.error.status ?? 0) ? 'permission' : mutation.error instanceof ApiError && [409,422].includes(mutation.error.status ?? 0) ? 'rolesConflict' : 'updateFailed')} />}
      <div className="admin-access-buttons"><Button disabled={mutation.isPending} onClick={() => void submit()}>{t(mutation.isPending ? 'saving' : 'rolesConfirm')}</Button><Button variant="outline" disabled={mutation.isPending} onClick={()=>{setConfirmed(null);mutation.reset();}}>{t('edit')}</Button><Button variant="ghost" disabled={mutation.isPending} onClick={close}>{t('cancel')}</Button></div>
    </>}
  </section>;
}
