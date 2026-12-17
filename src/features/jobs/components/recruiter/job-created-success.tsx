'use client';
import { PageTitle, PageDescription } from "@/components/shared/page-heading";

import { FileCheck2, Flame, Lightbulb } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toRecruiterJobView } from '../../utils/job-view';
import type { RecruiterJob } from '../../types';
import { JobManagementActions } from './job-management-actions';
import './create-job.css';
import { hotJobMessages } from '../../constants/hot-job-messages';
import './create-job-hot-option.css';

export function JobCreatedSuccess({ job, onPublished, hotRequested = false }: { job: RecruiterJob; onPublished: (job: RecruiterJob) => void; hotRequested?: boolean }) {
  const t = useTranslations('JobForm');
  return <section className="job-created-success" aria-labelledby="job-created-title">
    <div className="job-created-icon"><FileCheck2 size={52} strokeWidth={1.4} aria-hidden="true" /></div>
    <PageTitle id="job-created-title">{job.title}</PageTitle>
    <PageDescription className="job-created-description">{t('createdSuccess')}</PageDescription>
    {hotRequested && !job.isHot && <p className="hot-post-selected-note"><Flame size={20} aria-hidden="true" />{hotJobMessages.savedSelection}</p>}
    <JobManagementActions job={toRecruiterJobView(job)} created onPublished={onPublished} hotRequested={hotRequested} />
    {job.status === 'draft' && <p className="job-created-tip"><Lightbulb size={18} aria-hidden="true" />{t('createdTip')}</p>}
  </section>;
}
