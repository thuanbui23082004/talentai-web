'use client';
import { PageTitle, PageDescription } from "@/components/shared/page-heading";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { ArrowRight, CalendarDays, Check, CircleCheck, ContactRound, Crown, KeyRound, LockKeyhole, Mail, MapPin, Pencil, Phone, RotateCcw, UserRound } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentSubscription } from '@/features/recruiter-services';
import { formatDate } from '@/lib/utils';
import { useAccount, useAccountActions } from '@/features/account/hooks/use-account';
import { changePassword } from '@/features/account/services/account';
import { accountInputSchema, passwordInputSchema, type Account } from '@/features/account/schemas/account';
import { SettingsField, SettingsFrame, SettingsImage, SettingsLoadError, SettingsLoading } from '@/features/account/components/settings-shared';
import { useSettingsFeedback } from '../hooks/use-settings-feedback';
import { SettingsError } from '../errors';
import './recruiter-account.css';

function AccountSubscription() {
  const current = useCurrentSubscription();
  const active = current.data?.status === 'ACTIVE';
  const status = active ? 'Đang hoạt động' : current.data?.status === 'EXPIRED' ? 'Đã hết hạn' : current.data?.status === 'CANCELLED' ? 'Đã hủy' : 'Chưa có gói hoạt động';
  return <section className="account-subscription" aria-label="Gói dịch vụ hiện tại">
    <Crown className="account-subscription-watermark" aria-hidden="true" />
    {current.isPending ? <div className="space-y-3" role="status" aria-label="Đang tải gói dịch vụ"><Skeleton className="h-5 w-32" /><Skeleton className="h-8 w-48 max-w-full" /><Skeleton className="h-5 w-24" /></div> : current.isError ? <><h2>Gói dịch vụ</h2><p role="alert">Chưa thể tải thông tin gói.</p><Button variant="outline" size="sm" onClick={() => void current.refetch()}>Thử lại</Button></> : <>
      <div className="account-subscription-heading"><span><Crown size={21} aria-hidden="true" /></span><div><h2>{active ? 'Gói đang sử dụng' : 'Gói dịch vụ'}</h2><p>{current.data?.plan?.name ?? 'Chưa có gói hoạt động'}</p><span className={`account-subscription-status${active ? ' is-active' : ''}`}>{active && <CircleCheck size={13} aria-hidden="true" />}{status}</span></div></div>
      <div className="account-subscription-footer">{current.data?.expiresAt && <div className="account-subscription-expiry"><CalendarDays size={19} aria-hidden="true" /><div><span>Hiệu lực đến</span><strong>{formatDate(current.data.expiresAt)}</strong></div></div>}<Link href="/recruiter/pricing" className={buttonVariants({ size: 'sm' })} data-variant="primary">Quản lý gói<ArrowRight size={14} aria-hidden="true" /></Link></div>
    </>}
  </section>;
}

function PasswordForm({ onClose }: { onClose: () => void }) {
  const t = useTranslations('Settings');
  const feedback = useSettingsFeedback();
  const form = useForm<z.infer<typeof passwordInputSchema>>({ resolver: zodResolver(passwordInputSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });
  const [busy, setBusy] = useState(false);
  // Password values stay only in this form; they never enter the query/mutation cache.
  return <section className="settings-password-panel"><h2>{t('changePassword')}</h2><form noValidate onSubmit={form.handleSubmit(async values => { setBusy(true); try { await changePassword(values); form.reset(); feedback.success('passwordChanged'); } catch (failure) { if (failure instanceof SettingsError && failure.key === 'passwordIncorrect') form.setError('currentPassword', { type: 'server', message: 'passwordIncorrect' }); feedback.error(failure); } finally { setBusy(false); } })}>{(['currentPassword', 'newPassword', 'confirmPassword'] as const).map(name => <SettingsField key={name} id={name} label={t(name)} required error={form.formState.errors[name]?.message}><Input id={name} type="password" autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'} {...form.register(name)} disabled={busy} aria-invalid={!!form.formState.errors[name]} /></SettingsField>)}<p className="settings-password-hint">{t('errors.passwordRules')}</p><div className="settings-form-buttons"><Button type="submit" disabled={busy}>{t(busy ? 'saving' : 'changePassword')}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => { form.reset(); onClose(); }}>{t('close')}</Button></div></form></section>;
}
function AccountContent({ account }: { account: Account }) {
  const t = useTranslations('Settings');
  const actions = useAccountActions();
  const feedback = useSettingsFeedback();
  const defaults = { fullName: account.fullName, phone: account.phone ?? '', address: account.address ?? '' };
  const form = useForm<z.infer<typeof accountInputSchema>>({ resolver: zodResolver(accountInputSchema), defaultValues: defaults });
  const [passwordOpen, setPasswordOpen] = useState(false);
  useEffect(() => { if (!form.formState.isDirty) form.reset({ fullName: account.fullName, phone: account.phone ?? '', address: account.address ?? '' }); }, [account, form]);
  return <>
    <header className="settings-section-heading account-heading">
      <div><PageTitle>{t('account')}</PageTitle><PageDescription>{t('accountSubtitle')}</PageDescription></div>
      {account.status !== 'active' && <span className={`settings-status settings-status-${account.status}`}>{t(`accountStatuses.${account.status}`)}</span>}
      <div className="account-heading-art" aria-hidden="true"><ContactRound /><span><Pencil /></span></div>
    </header>
    <div className="settings-account-grid">
      <div className="account-details-card">
        <section className="settings-login">
          <h2><KeyRound size={20} aria-hidden="true" />{t('login')}</h2>
          <SettingsField id="account-email" label={t('email')} icon={<Mail size={16} aria-hidden="true" />}><Input id="account-email" type="email" value={account.email} readOnly /></SettingsField>
          <SettingsField id="account-password" label={t('password')} icon={<LockKeyhole size={16} aria-hidden="true" />}><Input id="account-password" type="password" value="********" readOnly autoComplete="off" /><Button className="settings-password-toggle" variant="ghost" size="sm" aria-expanded={passwordOpen} onClick={() => setPasswordOpen(value => !value)}><KeyRound size={14} aria-hidden="true" />{t('changePassword')}</Button></SettingsField>
          {passwordOpen && <PasswordForm onClose={() => setPasswordOpen(false)} />}
        </section>
        <section className="settings-contact">
          <h2><ContactRound size={20} aria-hidden="true" />{t('contact')}</h2>
          <form noValidate onSubmit={form.handleSubmit(async values => { try { const account = await actions.save.mutateAsync(values); form.reset({ fullName: account.fullName, phone: account.phone ?? '', address: account.address ?? '' }); feedback.success('saved'); } catch (failure) { if (failure instanceof SettingsError) for (const issue of failure.fieldErrors) { const field = (['fullName', 'phone', 'address'] as const).find(name => name === issue.field); if (field) form.setError(field, { type: 'server', message: 'invalid' }); } feedback.error(failure); } })}>
            {(['fullName', 'phone', 'address'] as const).map(name => {
              const Icon = name === 'fullName' ? UserRound : name === 'phone' ? Phone : MapPin;
              return <SettingsField key={name} id={`account-${name}`} label={t(name)} icon={<Icon size={16} aria-hidden="true" />} required={name === 'fullName'} error={form.formState.errors[name]?.message}><Input id={`account-${name}`} {...form.register(name)} placeholder={name === 'phone' ? t('phonePlaceholder') : name === 'address' ? t('addressPlaceholder') : undefined} disabled={actions.save.isPending} aria-invalid={!!form.formState.errors[name]} autoComplete={name === 'fullName' ? 'name' : name === 'phone' ? 'tel' : 'street-address'} /></SettingsField>;
            })}
            <div className="settings-form-buttons"><Button type="submit" disabled={actions.save.isPending}><Check size={16} aria-hidden="true" />{t(actions.save.isPending ? 'saving' : 'update')}</Button><Button type="button" variant="outline" disabled={actions.save.isPending} onClick={() => { form.reset(defaults); actions.save.reset(); }}><RotateCcw size={15} aria-hidden="true" />{t('cancel')}</Button></div>
          </form>
        </section>
      </div>
      <aside>
        <SettingsImage title={t('avatar')} url={account.avatarUrl} name={account.fullName} busy={actions.upload.isPending || actions.remove.isPending} onUpload={file => actions.upload.mutateAsync(file)} onRemove={() => actions.remove.mutateAsync()} />
        <AccountSubscription />
      </aside>
    </div>
  </>;
}
export function RecruiterAccount() {
  const query = useAccount();
  return <SettingsFrame tab="account">{query.isPending ? <SettingsLoading /> : !query.data ? <SettingsLoadError retry={() => void query.refetch()} /> : <AccountContent account={query.data} />}</SettingsFrame>;
}
