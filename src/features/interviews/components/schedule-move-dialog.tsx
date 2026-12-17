'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useScheduleClock, useScheduleDetail, useScheduleMutations } from '../hooks/use-schedule';
import { canMoveInterview, moveConflict, type InterviewMove } from '../schedule-move';
import { dateLabel, interviewDuration, timeLabel } from '../scheduling';
import type { RecruiterInterview } from '../types';
import { ScheduleAvatar, ScheduleError } from './schedule-shared';

function appointmentTime(start: string, end: string) {
    return `${timeLabel(start)}, ${dateLabel(start)} → ${timeLabel(end)}, ${dateLabel(end)}`;
}

export function ScheduleMoveDialog({ move, items, close, avatarUrl }: { move: InterviewMove; items: RecruiterInterview[]; close: () => void; avatarUrl?: string }) {
    const [observed, setObserved] = useState(move.item);
    const query = useScheduleDetail(move.item.id);
    const mutations = useScheduleMutations();
    const mutation = mutations.update;
    const now = useScheduleClock();
    const { toast } = useToast();
    const latest = query.data;
    const proposed = { ...move, item: observed, endTime: new Date(Date.parse(move.startTime) + Date.parse(observed.endTime) - Date.parse(observed.startTime)).toISOString() };
    const conflict = mutation.error instanceof ApiError && mutation.error.status === 409 && ['STALE_VERSION', 'CONFLICT'].includes(mutation.error.code);
    const rejected = mutation.error instanceof ApiError && ['INTERVIEW_TIME_CONFLICT', 'INVALID_INTERVIEW_STATE', 'INVALID_APPLICATION_STATUS'].includes(mutation.error.code);
    const needsReview = conflict || !!latest && latest.version > observed.version;
    const busy = mutation.isPending || query.isFetching;
    const allowed = !!latest && !query.isError && !rejected && canMoveInterview(latest, now) && Date.parse(proposed.startTime) > now;
    const overlap = moveConflict(proposed, items);
    async function submit() {
        if (!allowed || busy || needsReview || overlap) return;
        try {
            await mutation.mutateAsync({ id: observed.id, input: { version: observed.version, startTime: proposed.startTime, endTime: proposed.endTime } });
            toast({ title: observed.invitationStatus === 'draft' ? 'Đã đổi thời gian lịch nháp.' : 'Đã đổi lịch và yêu cầu ứng viên xác nhận lại.' });
            close();
        } catch { /* Keep the proposal and reviewed version. Never retry a write automatically. */ }
    }
    return <Modal open onOpenChange={open => { if (!open && !mutation.isPending) close(); }}><ModalContent className="iw-dialog iw-move-dialog" title="Xác nhận đổi lịch phỏng vấn" description="Kiểm tra thời gian trước khi lưu thay đổi."
        footer={<><Button variant="outline" disabled={mutation.isPending} onClick={close}>Giữ lịch cũ</Button><Button disabled={!allowed || busy || needsReview || overlap} onClick={() => void submit()}>{mutation.isPending ? 'Đang đổi lịch…' : 'Xác nhận đổi lịch'}</Button></>}>
        <div className="iw-move-person"><ScheduleAvatar name={observed.candidate?.fullName} src={avatarUrl} /><div><strong>{observed.candidate?.fullName || 'Ứng viên'}</strong><p>{observed.jobTitle}</p></div></div>
        <dl className="iw-move-times"><div><dt>Thời gian hiện tại</dt><dd>{appointmentTime(observed.startTime, observed.endTime)}</dd></div><div><dt>Thời gian mới</dt><dd>{appointmentTime(proposed.startTime, proposed.endTime)}</dd></div><div><dt>Thời lượng</dt><dd>{interviewDuration(proposed)} · GMT+7</dd></div></dl>
        <p className="iw-info-note">{observed.invitationStatus === 'draft' ? 'Lịch vẫn là bản nháp và chưa gửi đến ứng viên.' : 'Lời mời chuyển về Chờ phản hồi. Ứng viên cần xác nhận lại thời gian mới; thông báo được gửi theo cấu hình hệ thống.'}</p>
        {query.isPending && <p role="status">Đang kiểm tra lịch mới nhất…</p>}
        {query.isError && <ScheduleError error={query.error} retry={() => void query.refetch()} />}
        {mutation.error && <ScheduleError error={mutation.error} />}
        {overlap && <p className="iw-info-note" role="alert">Ứng viên đã có lịch trùng thời gian này. Giữ lịch cũ và chọn một khung giờ khác.</p>}
        {needsReview && <div className="iw-version-review"><p>Lịch vừa thay đổi. Thời gian bạn chọn vẫn được giữ; hãy tải và kiểm tra bản mới nhất.</p><Button variant="outline" disabled={busy} onClick={() => void query.refetch()}>Tải lịch mới nhất</Button>{latest && latest.version > observed.version && !query.isError && <><p>Lịch mới nhất: {appointmentTime(latest.startTime, latest.endTime)}</p><Button variant="outline" disabled={busy} onClick={() => { setObserved(latest); mutation.reset(); }}>Tôi đã kiểm tra lịch mới</Button></>}</div>}
        {!query.isPending && !query.isError && !allowed && !rejected && <p className="iw-info-note" role="status">Chỉ có thể kéo lịch chưa bắt đầu, chưa hoàn thành hoặc hủy đến một thời gian trong tương lai.</p>}
    </ModalContent></Modal>;
}
