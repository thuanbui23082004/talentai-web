'use client';
import { useState } from 'react';
import { Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { useHotJob } from '../../hooks/use-hot-job';
import { hotJobMessages as text } from '../../constants/hot-job-messages';
import type { RecruiterJobView } from '../../utils/job-view';
import { JobRequestError } from '../../services/errors';
import { useHotPostAccess } from '@/features/recruiter-services';
import { HotJobUpgradeDialog } from './hot-job-upgrade-dialog';
import './create-job-hot-option.css';

export function HotJobAction({ job, disabled, initialOpen = false }: { job: RecruiterJobView; disabled?: boolean; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [upgrade, setUpgrade] = useState(false);
  const access = useHotPostAccess();
  const { query, mutation, refresh, currentJob } = useHotJob(job.id, open && job.status === 'open');
  const isHot = currentJob?.isHot ?? currentJob?.posting?.isHot ?? job.isHot;
  const operation = query.data;
  const pending = operation?.status === 'PENDING';
  // GRANTED is request history, not the current visibility flag returned by the job API.
  const granted = operation?.status === 'GRANTED';
  // A granted job can be reactivated in the same valid period without new quota.
  const existingGrant = granted && !!operation.hotUntil && Date.parse(operation.hotUntil) > query.dataUpdatedAt && access.data?.status === 'ACTIVE';
  const entitled = access.allowed || existingGrant;
  const active = job.status === 'open';
  return <>
    <Button variant="outline" disabled={disabled} onClick={() => setOpen(true)}><Flame size={16} aria-hidden="true" />{isHot ? text.active : text.action}</Button>
    <Modal open={open} onOpenChange={value => { if (!mutation.isPending) setOpen(value); }}>
      <ModalContent title={text.title} description={text.description} className="max-w-md" footer={<>
        <Button variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>{text.cancel}</Button>
        {active && entitled && <Button loading={mutation.isPending} disabled={query.isPending || query.isError || query.isFetching || pending || isHot || mutation.isPending} onClick={() => { mutation.reset(); void mutation.mutateAsync().catch(() => undefined); }}>{mutation.isPending ? text.submitting : text.confirm}</Button>}
        {access.isSuccess && !entitled && !isHot && !pending && <Button className="hot-post-buy-button" onClick={() => { setOpen(false); setUpgrade(true); }}>{text.buy}</Button>}
      </>}>
        <p className="text-sm font-medium break-words">{job.title}</p>
        <div className="mt-3 text-sm" aria-live="polite">
          {!isHot && !pending && (access.isPending ? <p>{text.loading}</p> : access.isError ? <><p role="alert">{text.subscriptionError}</p><Button variant="outline" className="mt-3" onClick={() => void access.refetch()}>{text.retry}</Button></> : !entitled ? <p>{access.exhausted ? text.exhausted : text.noPlan}</p> : null)}
          {!active ? <p>{text.inactive}</p> : query.isPending ? <p>{text.loading}</p> : <>
            {(query.isError || mutation.isError) && <p role="alert">{mutation.error instanceof JobRequestError && mutation.error.status === 412 ? text.inactive : mutation.error instanceof JobRequestError && mutation.error.status === 403 ? text.forbidden : text.error}</p>}
            {pending && <p>{text.pending}</p>}
            {isHot && <p>{text.granted}</p>}
            {granted && !isHot && <p>{text.reactivate}</p>}
            {operation?.status === 'REJECTED' && <p role="alert">{operation.errorCode === 'HOT_POST_QUOTA_EXCEEDED' ? text.quota : text.rejected}</p>}
            {(query.isError || mutation.isError || pending) && <Button className="mt-3" variant="outline" disabled={query.isFetching} onClick={refresh}>{text.retry}</Button>}
          </>}
        </div>
      </ModalContent>
    </Modal>
    <HotJobUpgradeDialog open={upgrade} onOpenChange={setUpgrade} />
  </>;
}
