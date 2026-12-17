'use client';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Eye, List, Megaphone, PenLine, Send, Trash2 } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useJobManagement } from '@/features/jobs/hooks/use-create-job';
import { publishIssues } from '@/lib/api/job-posting-validation';
import { JobRequestError } from '@/features/jobs/services/errors';
import { canPublishJob } from '../../utils/job-status';
import type { RecruiterJobView } from '@/features/jobs/utils/job-view';
import type { RecruiterJob } from '../../types';
import './create-job.css';
import { HotJobAction } from './hot-job-action';

export function JobManagementActions({ job, created = false, onPublished, children, hotRequested = false }: { job: RecruiterJobView; created?: boolean; onPublished?: (job: RecruiterJob) => void; children?: ReactNode; hotRequested?: boolean }) {
  const t = useTranslations('JobForm'); const router = useRouter(); const actions = useJobManagement(job.id);
  const [confirmation, setConfirmation] = useState<'delete' | 'publish' | null>(null);
  const { toast } = useToast();
  const guard = useRef(false);
  const busy = actions.publish.isPending || actions.remove.isPending;
  const [issues, setIssues] = useState<ReturnType<typeof publishIssues>>([]);
  const open = (action: 'delete' | 'publish') => {
    actions.publish.reset();
    actions.remove.reset();
    setIssues(action === 'publish' ? publishIssues(job.posting, Date.now()) : []);
    setConfirmation(action);
  };
  const invalid = issues.length > 0 || (actions.publish.error instanceof JobRequestError && actions.publish.error.messageKey === 'invalid');
  async function confirm() {
    if (guard.current || !confirmation) return;
    guard.current = true;
    try {
      if (confirmation === 'delete') { await actions.remove.mutateAsync(); setConfirmation(null); toast({ title: t('deleted') }); router.replace('/recruiter/jobs'); }
      else {
        const current = publishIssues(job.posting, Date.now());
        if (current.length) { setIssues(current); return; }
        const result = await actions.publish.mutateAsync();
        toast({ title: t(result.status === 'open' ? 'published' : 'submittedReview') });
        setConfirmation(null);
        onPublished?.(result);
      }
    } catch (error) {
      if (confirmation === 'publish' && error instanceof JobRequestError && error.messageKey === 'invalid') {
        setIssues(publishIssues(job.posting, Date.now(), error.fieldErrors.map(item => item.field)));
        return;
      }
      toast({ title: error instanceof JobRequestError ? error.validationHint || t(`errors.${error.messageKey}`) : t('errors.requestFailed'), variant: 'error' });
    } finally { guard.current = false; }
  }
  return <section className={`job-management ${created ? 'job-created-management' : ''}`} aria-label={t('manageJob')}>
    <div className="job-management-buttons">
      {created ? <>
        <Link className={buttonVariants({ variant: 'secondary' })} href="/recruiter/jobs"><List size={16} />{t('createdList')}</Link>
        <Link className={buttonVariants({ variant: 'secondary' })} href={`/recruiter/jobs/${job.id}`}><Eye size={16} />{t('createdPreview')}</Link>
      </> : job.status !== 'locked' && !busy && <Link className="job-edit-link" href={`/recruiter/jobs/${job.id}/edit`}><PenLine size={14} />{t('editHeading')}</Link>}
      {canPublishJob(job.status, job.postingStatus) && <Button size={created ? 'default' : 'sm'} disabled={busy} onClick={() => open('publish')}>{created ? <Megaphone size={16} /> : <Send size={13} />}{t(created ? 'createdPublish' : 'publishJob')}</Button>}
   
      <HotJobAction key={job.status} job={job} disabled={busy} initialOpen={hotRequested && job.status === 'open'} />
      {children}
      {!created && <Button className="job-delete-button" size="sm" variant="outline" disabled={busy} onClick={() => open('delete')}><Trash2 size={13} />{t('deleteJob')}</Button>}
    </div>
    {confirmation === 'delete' && <Modal open onOpenChange={value => { if (!value && !busy) setConfirmation(null); }}>
      <ModalContent
        title={t('deleteTitle')}
        description={t('deleteDescription', { title: job.title })}
        className="max-w-md"
        footer={<>
          <Button variant="outline" disabled={busy} onClick={() => setConfirmation(null)}>{t('cancel')}</Button>
          <Button variant="destructive" loading={busy} onClick={() => void confirm()}><Trash2 size={16} />{t(busy ? 'saving' : 'confirmDelete')}</Button>
        </>}
      >
      </ModalContent>
    </Modal>}
    {confirmation === 'publish' && <Modal open onOpenChange={value => { if (!value && !busy) setConfirmation(null); }}>
      <ModalContent
        title={invalid ? 'Chưa thể đăng tin tuyển dụng' : t('publishTitle')}
        description={invalid ? undefined : t('publishDescription', { title: job.title })}
        className="max-w-md"
        footer={<>
          <Button variant="outline" disabled={busy} onClick={() => setConfirmation(null)}>{t('cancel')}</Button>
          {invalid ? <Link className={buttonVariants()} href={`/recruiter/jobs/${job.id}/edit`}><PenLine />{t('editHeading')}</Link> :
            <Button loading={busy} disabled={busy} onClick={() => void confirm()}><Send size={16} />{t(busy ? 'saving' : 'confirmPublish')}</Button>}
        </>}
      >
        {invalid && <div role="alert" className="text-sm">
          {issues.length ? <ul className="space-y-3">
            {issues.map(issue => <li key={issue.field}>
              <strong className="block font-semibold text-destructive">{issue.label}</strong>
              <p className="mt-0.5">{issue.message}</p>
            </li>)}
          </ul> : <p>Máy chủ từ chối đăng tin nhưng không chỉ rõ trường bị lỗi. Hãy tải lại tin để kiểm tra dữ liệu mới nhất.</p>}
        </div>}
      </ModalContent>
    </Modal>}
  </section>;
}
