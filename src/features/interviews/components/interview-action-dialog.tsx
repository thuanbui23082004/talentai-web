'use client';

import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { useCandidateInterview } from '../hooks/use-candidate-interviews';
import { useScheduleDetail } from '../hooks/use-schedule';
import { CandidateInterviewResponseDialog } from './candidate-interview-response';
import { ScheduleActionDialog } from './schedule-action-dialog';
import { ScheduleFormDialog } from './schedule-form';
import './candidate-interviews.css';

export type InterviewAction = 'edit' | 'cancel' | 'accepted' | 'declined';

type Props = {
    action: InterviewAction;
    applicationId: string;
    interviewId: string;
    invitationRevision: number;
    version: number;
    close: () => void;
};

// Only fetch the full interview when opening a dialog. Never respond to a newer invitation
// using the date and location the user saw on an older card.
export function InterviewActionDialog({ action, applicationId, interviewId, invitationRevision, version, close }: Props) {
    const responding = action === 'accepted' || action === 'declined';
    const candidate = useCandidateInterview(responding ? interviewId : '', 'always');
    const recruiter = useScheduleDetail(responding ? '' : interviewId, 'always');
    const query = responding ? candidate : recruiter;
    const item = query.data;
    const loading = !query.isFetchedAfterMount && query.isFetching;
    if (loading || query.isError || !item || item.id !== interviewId || item.applicationId !== applicationId || item.version < version ||
        item.invitationRevision !== invitationRevision || item.status !== 'scheduled' ||
        (responding && item.invitationStatus !== 'pending')) {
        return <Modal open onOpenChange={open => { if (!open) close(); }}>
            <ModalContent title="Lịch phỏng vấn" footer={<>
                <Button variant="outline" onClick={close}>Đóng</Button>
                {query.isError && <Button loading={query.isFetching} onClick={() => void query.refetch()}>Thử lại</Button>}
            </>}>
                <p role="status">{loading ? 'Đang tải lịch phỏng vấn…' : query.isError ? 'Chưa tải được lịch phỏng vấn.'
                    : 'Lịch đã thay đổi. Chọn “Xem lịch” để kiểm tra thông tin mới nhất.'}</p>
            </ModalContent>
        </Modal>;
    }
    if (responding && candidate.data) return <CandidateInterviewResponseDialog item={candidate.data} response={action}
        close={close} reload={() => candidate.refetch({ throwOnError: true })} />;
    if (!recruiter.data) return null;
    if (action === 'edit') return <ScheduleFormDialog item={recruiter.data} close={close} />;
    return <ScheduleActionDialog item={recruiter.data} action="cancel" close={close}
        reload={async () => (await recruiter.refetch({ throwOnError: true })).data} />;
}
