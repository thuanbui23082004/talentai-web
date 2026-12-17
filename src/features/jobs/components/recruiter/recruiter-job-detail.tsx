'use client';
import { PageTitle, PageDescription } from "@/components/shared/page-heading";

import Link from 'next/link';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft, ArrowRight, BarChart3, BriefcaseBusiness, Building2, CalendarDays, Clock3, Eye, FileText, Gift, GraduationCap, House, Layers3, MapPin,
  Pause, Play, Share2, UsersRound, UserRound, Wallet, X, Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { Modal, ModalContent } from '@/components/ui/modal';
import { canChangeJobStatus } from '../../utils/job-status';
import type { RecruiterJobView } from '../../utils/job-view';
import { JobManagementActions } from './job-management-actions';
import { TextList } from '../job-text-list';
import { postingStatusLabels } from '@/lib/jobs/recruiter-filters';
import { RecruiterScreening } from '@/features/matching';
import { useJobStatus } from '../../hooks/use-create-job';
import { JobRequestError } from '../../services/errors';
import { getPublicJobSharePath, JobShareUnavailableError } from '../../services/job-sharing';
import './recruiter-job-detail-toolbar.css';

type Action = 'pause' | 'close' | 'reopen';

export function RecruiterJobDetail({ job }: { job: RecruiterJobView }) {
  const t = useTranslations('Recruiter');
  const status = job.status;
  const mutation = useJobStatus(job.id);
  const formText = useTranslations('JobForm');
  const { toast } = useToast();
  const [confirmation, setConfirmation] = useState<Action | null>(null);
  const [sharing, setSharing] = useState(false);
  const shareGuard = useRef(false);

  async function share() {
    if (shareGuard.current) return;
    shareGuard.current = true;
    setSharing(true);
    try {
      const path = await getPublicJobSharePath(job);
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      toast({ title: t('detailCopiedNotice') });
    } catch (error) {
      toast({ title: t(error instanceof JobShareUnavailableError ? 'detailShareUnavailable' : 'detailCopyFailed'), variant: 'error' });
    } finally {
      shareGuard.current = false;
      setSharing(false);
    }
  }

  async function confirmAction() {
    if (!confirmation || mutation.isPending) return;
    try { await mutation.mutateAsync(confirmation); setConfirmation(null); toast({ title: formText('statusSaved') }); }
    catch (error) { toast({ title: formText(`errors.${error instanceof JobRequestError ? error.messageKey : 'requestFailed'}`), variant: 'error' }); }
  }
  function openConfirmation(action: Action) { mutation.reset(); setConfirmation(action); }

  const facts = [
    { label: t('detailExperience'), value: job.hasExperience ? job.experienceLabel ?? t('detailYears', { count: job.experience }) : '', Icon: GraduationCap },
    { label: t('type'), value: t(job.type), Icon: Layers3 },
    { label: t('locationLabel'), value: job.location, Icon: MapPin },
    { label: t('detailCompany'), value: job.company, Icon: Building2 },
  ].filter(fact => fact.value);
  const statusLabel = job.postingStatus ? postingStatusLabels[job.postingStatus] : t(status);
  const statusNote = (['open', 'draft', 'paused', 'closed'] as const).find(value => value === status);
  const metrics = [
    { label: t('candidates'), value: job.hasApplicantCount ? job.applicants : undefined, Icon: UsersRound },
    { label: 'Lượt xem', value: job.hasViewCount ? job.viewCount : undefined, Icon: Eye },
    { label: t('detailUpdatedAgo'), value: job.hasUpdatedAt ? t('detailHours', { count: job.hours }) : undefined, Icon: Clock3 },
  ].filter(metric => metric.value !== undefined);
  const sections = [
    { key: 'description', title: t('description'), Icon: FileText },
    { key: 'requirements', title: t('detailRequirements'), Icon: UserRound },
    { key: 'benefits', title: t('detailBenefits'), Icon: Gift },
  ] as const;
  const applicantsUrl = `/recruiter/candidates?jobId=${job.id}`;
  const hasPostingInfo = job.createdDateLabel !== '—' || job.recruitmentPeriodLabel !== '—' || job.hasHeadcount || job.hasApplicantCount || job.hasViewCount;

  return (
    <div className="jobs-page recruiter-job-detail-page">
      <div className="detail-command-bar">
        <Link href="/recruiter/jobs" className="detail-back">
          <ArrowLeft size={18} aria-hidden="true" />
          <div><PageTitle>{t('jobDetailHeading')}</PageTitle><PageDescription>{t('jobDetailSubtitle')}</PageDescription></div>
        </Link>
        <JobManagementActions job={job}>
          <Link href={applicantsUrl} className="detail-applicants-button"><UsersRound size={16} aria-hidden="true" />Xem ứng viên</Link>
          {status === 'open' && (
            <Button variant="outline" disabled={mutation.isPending} onClick={() => openConfirmation('pause')}>
              <Pause size={14} />{t('pauseJob')}
            </Button>
          )}
          {canChangeJobStatus(status, 'reopen', job.postingStatus) && (
            <Button variant="outline" disabled={mutation.isPending} onClick={() => openConfirmation('reopen')}>
              <Play size={14} />{t('reopenJob')}
            </Button>
          )}
          {(status === 'open' || status === 'paused') && (
            <Button variant="outline" disabled={mutation.isPending} onClick={() => openConfirmation('close')}>
              <X size={14} />{t('closeJob')}
            </Button>
          )}
          <Button variant="outline" loading={sharing} disabled={sharing || mutation.isPending} onClick={share}>
            <Share2 size={14} />
            {t('detailShare')}
          </Button>
        </JobManagementActions>
      </div>

      <header className="detail-hero">
        <span className="detail-hero-logo">{job.companyLogoUrl && (/^https?:\/\//i.test(job.companyLogoUrl) || /^\/(?!\/)/.test(job.companyLogoUrl)) ? <Image src={job.companyLogoUrl} alt="" width={72} height={72} unoptimized /> : <Building2 aria-hidden="true" />}</span>
        <div className="detail-hero-content"><h2>{job.title}</h2><p>{job.company}</p><ul className="detail-hero-meta"><li><BriefcaseBusiness aria-hidden="true" />{t(job.type)}</li>{job.locationDetail && <li><MapPin aria-hidden="true" />{job.locationDetail}</li>}<li><Wallet aria-hidden="true" />{job.salary === 'negotiable' ? t('negotiable') : job.salary}</li></ul></div>
        <div className="detail-hero-art" aria-hidden="true"><BriefcaseBusiness /><span><UsersRound /></span></div>
      </header>

      <nav className="detail-section-nav" aria-label={t('jobDetailHeading')}><a href="#job-overview" aria-current="page"><House size={19} aria-hidden="true" />{t('detailOverview')}</a><Link href={applicantsUrl}><UsersRound size={19} aria-hidden="true" />{t('candidates')}{job.hasApplicantCount && <span>({job.applicants})</span>}</Link></nav>

      {confirmation && (
        <Modal open onOpenChange={open => { if (!open && !mutation.isPending) setConfirmation(null); }}>
          <ModalContent
            title={t('detailConfirmTitle')}
            description={confirmation === 'close' && job.postingStatus ? formText('closePermanent') : t('detailConfirmDescription')}
            className="max-w-md"
            footer={<>
              <Button variant="outline" disabled={mutation.isPending} onClick={() => setConfirmation(null)}>{t('cancel')}</Button>
              <Button loading={mutation.isPending} onClick={() => void confirmAction()}>{mutation.isPending ? formText('saving') : t('detailConfirm')}</Button>
            </>}
          >
            <p className="rounded-xl bg-secondary/60 px-4 py-3 text-sm font-medium break-words">{job.title}</p>
          </ModalContent>
        </Modal>
      )}

      <div className="detail-columns">
        <article className="detail-overview-card" id="job-overview">
          <section className="detail-highlights"><h2><Zap size={20} aria-hidden="true" />{t('detailHighlights')}</h2>
          <dl className="detail-facts">
            {facts.map(({ label, value, Icon }) => (
              <div key={label}><dt><span className="detail-fact-icon" aria-hidden="true"><Icon /></span><span>{label}</span></dt><dd>{value}</dd></div>
            ))}
          </dl>
          </section>

          {sections.filter(section => job[section.key].some(text => text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, '').trim())).map(({ key, title, Icon }) => (
            <section className="detail-content-section" key={key}>
              <h2><Icon size={20} aria-hidden="true" />{title}</h2>
              <TextList text={job[key].join('\n\n')} heading={title} />
            </section>
          ))}
          <div className="detail-screening"><RecruiterScreening jobId={job.id} /></div>
        </article>

        <aside className="detail-sidebar">
        <section className={`detail-status-card detail-status-${status}`} aria-label={t('status')}><div><span className="detail-status-dot" /><div><strong aria-live="polite">{statusLabel}</strong>{statusNote && <p>{t(`detailStatusNotes.${statusNote}`)}</p>}</div></div></section>
        {metrics.length > 0 && <section className="detail-statistics"><h2><BarChart3 size={20} aria-hidden="true" />{t('detailStats')}</h2><ul>{metrics.map(({ label, value, Icon }) => <li key={label}><Icon aria-hidden="true" /><strong>{value}</strong><span>{label}</span></li>)}</ul></section>}
        {hasPostingInfo && <section className="detail-info-card">
          <div className="detail-info-heading">
            <h2><CalendarDays size={20} aria-hidden="true" />{t('detailPostingInfo')}</h2>
          </div>
          <dl className="detail-info-list">
            {job.createdDateLabel !== '—' && <div><dt><CalendarDays aria-hidden="true" />{t('detailCreated')}</dt><dd>{job.createdDateLabel}</dd></div>}
            {job.recruitmentPeriodLabel !== '—' && <div><dt><CalendarDays aria-hidden="true" />{t('detailRecruitmentPeriod')}</dt><dd>{job.recruitmentPeriodLabel}</dd></div>}
            {job.hasHeadcount && <div><dt><BriefcaseBusiness aria-hidden="true" />{t('detailHeadcount')}</dt><dd>{job.headcount}</dd></div>}
            {job.hasApplicantCount && <div className="detail-applicant-info"><dt><UsersRound aria-hidden="true" />{t('detailApplicantCount')}</dt><dd><strong>{job.applicants}</strong><Link href={applicantsUrl}>{t('detailApplicantsLink')}<ArrowRight size={14} aria-hidden="true" /></Link></dd></div>}
            {job.hasViewCount && <div><dt><Eye aria-hidden="true" />{t('detailViews')}</dt><dd>{job.viewCount}</dd></div>}
          </dl>
        </section>}
        </aside>
      </div>
    </div>
  );
}
