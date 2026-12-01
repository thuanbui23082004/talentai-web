'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BriefcaseBusiness, CreditCard, Layers3 } from 'lucide-react';
import type { ReactNode } from 'react';
import './services.css';
export function ServiceFrame({ active, children }: { active: 'services' | 'pricing' | 'payment-history'; children: ReactNode }) {
  const t = useTranslations('RecruiterServices');
  return <div className="service-portal"><nav className="service-page-nav" aria-label={t('navigation')}>{([{ page: 'services', Icon: BriefcaseBusiness }, { page: 'pricing', Icon: Layers3 }, { page: 'payment-history', Icon: CreditCard }] as const).map(({ page, Icon }) => <Link key={page} href={`/recruiter/${page}`} className={active === page ? 'is-active' : ''} aria-current={active === page ? 'page' : undefined}><Icon size={19} className="mr-2 shrink-0" aria-hidden="true" />{t(page)}</Link>)}</nav>{children}</div>;
}
