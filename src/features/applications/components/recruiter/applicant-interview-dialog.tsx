'use client';

import { ScheduleFormDialog } from '@/features/interviews';
import { Modal, ModalContent, Button, Alert } from '@/components/ui';
import { useJobApplicant } from '../../hooks/use-recruiter-applications';
import type { JobApplicant } from '../../types';

/** The create/send endpoint commits the invitation and application stage together. */
export function ApplicantInterviewDialog({ applicant, close }: { applicant: JobApplicant; close: () => void }) {
    return <ScheduleFormDialog lockedApplicant={applicant} close={close} />;
}

export function ApplicantInterviewDialogById({ applicationId, close }: { applicationId: string; close: () => void }) {
    const query = useJobApplicant(applicationId);
    if (query.data && !query.isError) return <ApplicantInterviewDialog applicant={query.data} close={close} />;
    return <Modal open onOpenChange={open => { if (!open) close(); }}><ModalContent title="Đặt lịch phỏng vấn" footer={<Button variant="outline" onClick={close}>Quay lại</Button>}>
        {query.isError ? <Alert variant="error" title="Không thể tải hồ sơ để đặt lịch"><p>Kiểm tra quyền truy cập và thử lại. Trạng thái hồ sơ chưa thay đổi.</p><Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button></Alert> : <p role="status">Đang tải hồ sơ ứng viên…</p>}
    </ModalContent></Modal>;
}
