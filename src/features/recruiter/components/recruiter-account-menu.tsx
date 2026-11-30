'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useId } from 'react';
import { ChevronDown, ContactRound, Gem, LogOut, ArrowUpRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { NavigationDetails } from '@/components/shared/navigation-details';
import { useAccount } from '@/features/account';
import { LogoutButton } from '@/features/auth';
import { useCurrentSubscription } from '@/features/recruiter-services';
import { formatDate } from '@/lib/utils';

export function RecruiterAccountMenu() {
  const summaryId = useId();
  const t = useTranslations('Recruiter');
  const settings = useTranslations('Settings');
  const account = useAccount();
  const name = account.data?.fullName ?? t('account');
  const initials = account.data?.fullName.trim().split(/\s+/).slice(-2).map(word => word[0]).join('') ?? '';
  const avatar = account.data?.avatarUrl;
  const current = useCurrentSubscription();
  const subscription = current.data;
  const activePlan = subscription?.status === 'ACTIVE' ? subscription.plan : undefined;
  const inactiveLabel = subscription?.status === 'EXPIRED' ? 'Gói đã hết hạn' : subscription?.status === 'CANCELLED' ? 'Gói đã hủy' : 'Chưa có gói hoạt động';
  const planLabel = current.isPending ? 'Đang tải gói…' : current.isError ? 'Chưa tải được gói' : activePlan?.name ?? inactiveLabel;

  return <NavigationDetails className="recruiter-account-menu group relative">
    <summary role="button" className="recruiter-user min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden" aria-label={t('accountMenu')} aria-describedby={summaryId}>
      <span className="user-avatar" aria-hidden="true">{avatar && (/^https?:\/\//i.test(avatar) || /^\/(?!\/)/.test(avatar)) ? <Image src={avatar} width={36} height={36} alt="" unoptimized /> : initials}</span>
      <span id={summaryId} className="account-summary"><strong>{name}</strong><small className="account-plan" data-active={Boolean(activePlan && !current.isError)}><Gem size={12} aria-hidden="true" /><span>{planLabel}</span></small></span>
      <ChevronDown size={14} aria-hidden="true" className="account-chevron shrink-0 group-open:rotate-180" />
    </summary>
    <nav aria-label={t('accountMenu')} className="absolute top-full right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-2 text-foreground shadow-float">
      <div className="px-3 pt-2 pb-3"><p className="break-words text-sm font-semibold">{name}</p><p className="mt-1 text-xs text-muted-foreground">{account.data ? settings(`roles.${account.data.role}`) : t('account')}</p></div>
      <section aria-label="Gói dịch vụ hiện tại" className="mb-2 rounded-xl border border-primary/10 bg-secondary/50 p-3">
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Gem size={14} className="text-primary" aria-hidden="true" />Gói hiện tại</p>
        <p className="mt-2 break-words text-sm font-semibold text-foreground" role="status">{planLabel}</p>
        {!current.isPending && !current.isError && activePlan && subscription?.expiresAt && <p className="mt-1 text-xs text-muted-foreground">Hiệu lực đến {formatDate(subscription.expiresAt)}</p>}
        {current.isError ? <button type="button" onClick={() => void current.refetch()} className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-primary">Thử tải lại gói</button> : <Link href="/recruiter/pricing" className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline">Quản lý gói<ArrowUpRight size={14} aria-hidden="true" /></Link>}
      </section>
      <Link href="/recruiter/account" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-secondary hover:text-primary focus-visible:bg-secondary"><ContactRound size={16} aria-hidden="true" />{t('account')}</Link>
      <LogoutButton className="min-h-11 w-full justify-start rounded-lg px-3 text-sm text-foreground hover:bg-secondary hover:text-primary focus-visible:bg-secondary"><LogOut size={16} aria-hidden="true" />{t('logout')}</LogoutButton>
    </nav>
  </NavigationDetails>;
}
