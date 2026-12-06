'use client';

import Link from 'next/link';
import { useDraggable } from '@dnd-kit/core';
import { CalendarDays, FileText, MoreVertical } from 'lucide-react';
import { Button, Select } from '@/components/ui';
import { CandidateAvatar } from '@/components/shared/candidate-avatar';
import { formatDate } from '@/lib/utils';
import { JOB_APPLICANT_TRANSITIONS } from '@/lib/api/job-applicant-transitions';
import { JOB_APPLICANT_STATUS_LABELS } from '../../job-applicant-messages';
import type { JobApplicant } from '../../types';
export function JobPipelineCard({
  item,
  disabled,
  onMove,
  onCv
}: {
  item: JobApplicant;
  disabled: boolean;
  onMove: (item: JobApplicant, status: JobApplicant['status']) => void;
  onCv: (item: JobApplicant) => void;
}) {
  const targets = JOB_APPLICANT_TRANSITIONS[item.status];
  const {
    setNodeRef,
    attributes,
    listeners,
    isDragging
  } = useDraggable({
    id: item.id,
    disabled: disabled || !targets.length
  });
  const name = item.fullName || 'Chưa cập nhật tên';
  return <article ref={setNodeRef} data-application-id={item.id} className={`pipeline-card job-pipeline-card ${isDragging ? 'pipeline-card-dragging' : ''}`}>
        <header className="pipeline-card-header">
            <CandidateAvatar className="pipeline-avatar" name={name} src={item.avatarUrl} />
            <div>
                <Link className="pipeline-candidate-name" title={name} href={`/recruiter/candidates/${item.id}?from=job`}>{name}</Link>
                <p title={item.email || undefined}>{item.email || 'Chưa cung cấp email'}</p>
            </div>
            {!!targets.length && <Button variant="ghost" size="icon-sm" className="job-pipeline-grip" {...attributes} {...listeners} disabled={disabled} aria-label={`Kéo thẻ của ${name}`}><MoreVertical size={16} aria-hidden="true" /></Button>}
        </header>
        {(item.jobTitle || item.headline) && <p className="job-pipeline-position">{item.jobTitle || item.headline}</p>}
        <footer className="pipeline-card-meta">
            <span><CalendarDays size={14} aria-hidden="true" />{formatDate(item.appliedAt)}</span>
            <Button variant="ghost" size="sm" onClick={() => onCv(item)} aria-label={`Xem CV của ${name}`}>
                <FileText size={15} aria-hidden="true" />Xem CV
            </Button>
        </footer>
        <div className="job-pipeline-card-actions"><Select aria-label={`Chuyển trạng thái của ${name}`} value={item.status} disabled={disabled || !targets.length} options={[{
      value: item.status,
      label: JOB_APPLICANT_STATUS_LABELS[item.status],
      disabled: true
    }, ...targets.map(status => ({
      value: status,
      label: JOB_APPLICANT_STATUS_LABELS[status]
    }))]} onValueChange={value => {
      const target = targets.find(status => status === value);
      if (target) onMove(item, target);
    }} /></div>
    </article>;
}
