"use client";

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';
import { postingStatusLabels } from '@/lib/jobs/recruiter-filters';
import type { RecruiterJobView } from '../../utils/job-view';
import './recruiter-job-card.css';

export function RecruiterJobCard({ job }: { job: RecruiterJobView }) {
    const t = useTranslations('Recruiter');
    const [failedLogo, setFailedLogo] = useState<string>();
    const logo = job.companyLogoUrl;
    const status = job.postingStatus ?? job.status;
    const statusLabel = job.postingStatus ? postingStatusLabels[job.postingStatus] : t(job.status);

    return <Link href={`/recruiter/jobs/${job.id}`} className="job-card recruiter-job-card-link" aria-label={`${t('detail')}: ${job.title}`}>
        <span className="recruiter-job-card-logo" aria-hidden="true">
            {logo && failedLogo !== logo ? <Image src={logo} alt="" width={52} height={52} unoptimized onError={() => setFailedLogo(logo)} /> : <span>{job.initials}</span>}
        </span>
        <div className="recruiter-job-card-content">
            <div className="recruiter-job-card-heading">
                <h2 className="recruiter-job-card-title">{job.title}</h2>
                <span className="recruiter-job-card-status" data-status={status}>{statusLabel}</span>
            </div>
            <p className="recruiter-job-card-company">{job.company}</p>
            <ul className="recruiter-job-card-meta job-card-meta" aria-label="Thông tin việc làm">
                <li className="recruiter-job-card-salary">{job.salary === 'negotiable' ? t('negotiable') : job.salary}</li>
                <li>{job.locationDetail || job.location}</li>
                <li>{t(job.type)}</li>
            </ul>
            <div className="recruiter-job-card-footer">
                {job.hasUpdatedAt && <small>{t('updated', { hours: job.hours })}</small>}
                <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
        </div>
    </Link>;
}
