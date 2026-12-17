'use client';
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { useScheduleClock, useScheduleMutations } from '../hooks/use-schedule';
import { canSendInvitation, dateLabel, timeLabel } from '../scheduling';
import type { RecruiterInterview } from '../types';
import { ScheduleError } from './schedule-shared';

export function ScheduleActionDialog({ item, action, reload, close }: {
    item: RecruiterInterview; action: 'send' | 'cancel'; reload: () => Promise<RecruiterInterview | undefined>; close: () => void;
}) {
    const mutations = useScheduleMutations(); const { toast } = useToast(); const now = useScheduleClock();
    const [observed, setObserved] = useState(item);
    const [reason, setReason] = useState('');
    const [latest, setLatest] = useState<RecruiterInterview>();
    const [refreshing, setRefreshing] = useState(false);
    const [reloadError, setReloadError] = useState<unknown>();
    const mutation = action === 'send' ? mutations.send : mutations.cancel;
    const conflict = mutation.error instanceof ApiError && mutation.error.status === 409;
    const changed = item.version > observed.version;
    const needsReview = conflict || changed || !!latest;
    const missingMessage = action === 'send' && item.invitationStatus === 'draft' && !item.message?.trim();
    const allowed = action === 'send' ? canSendInvitation(item) && Date.parse(item.startTime) > now : item.status === 'scheduled';
    const busy = mutation.isPending || refreshing;

    async function refresh() {
        setRefreshing(true); setReloadError(undefined);
        try { const fresh = await reload(); if (fresh) setLatest(fresh); }
        catch (error) { setReloadError(error); }
        finally { setRefreshing(false); }
    }
    async function submit() {
        if (needsReview || !allowed || busy || missingMessage) return;
        try {
            if (action === 'send') await mutations.send.mutateAsync({ id: item.id, version: observed.version });
            else await mutations.cancel.mutateAsync({ id: item.id, version: observed.version, reason: reason.trim() });
            toast({ title: action === 'send' ? 'Đã gửi lời mời phỏng vấn.' : 'Đã hủy lịch phỏng vấn.' }); close();
        } catch { /* Keep the reason and the exact version the user reviewed. */ }
    }
    return <Modal open onOpenChange={open => { if (!open && !busy) close(); }}><ModalContent className="iw-dialog iw-confirm-dialog"
        title={action === 'send' ? 'Xác nhận gửi lời mời' : 'Hủy buổi phỏng vấn'} description={`${item.candidate?.fullName || 'Ứng viên'} · ${item.round || 'Buổi phỏng vấn'}`}
        footer={<><Button variant="outline" disabled={busy} onClick={close}>Quay lại</Button><Button disabled={busy || needsReview || !allowed || missingMessage || (action === 'cancel' && !reason.trim())} onClick={() => void submit()}>{busy ? 'Đang xử lý…' : action === 'send' ? 'Xác nhận gửi lời mời' : 'Xác nhận hủy lịch'}</Button></>}>
        <dl className="iw-confirm-summary"><div><dt>Ngày phỏng vấn</dt><dd>{dateLabel(item.startTime)}</dd></div><div><dt>Giờ Việt Nam</dt><dd>{timeLabel(item.startTime)} – {timeLabel(item.endTime)}</dd></div><div><dt>Hình thức</dt><dd>{item.mode === 'online' ? 'Trực tuyến' : 'Trực tiếp'}</dd></div></dl>
        {action === 'send' && <div className="rounded-xl border border-border p-3 text-sm">
            <strong>Lời nhắn cho ứng viên</strong>
            <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{missingMessage ? 'Hãy chọn Đổi lịch để bổ sung lời nhắn trước khi gửi.' : item.message || 'Không có lời nhắn.'}</p>
        </div>}
        {action === 'cancel' ? <label className="iw-cancel-label" htmlFor="iw-cancel-reason">Lý do hủy <span>*</span><Textarea id="iw-cancel-reason" value={reason} onChange={event => setReason(event.target.value)} disabled={busy} maxLength={500} rows={3} placeholder="Thông tin này sẽ được lưu cùng lịch phỏng vấn." /></label> : <p className="iw-info-note">Ứng viên sẽ nhận thông báo trên hệ thống và email theo cấu hình gửi thư.</p>}
        {mutation.error && <ScheduleError error={mutation.error} />}
        {!!reloadError && <ScheduleError error={reloadError} />}
        {needsReview && <div className="iw-version-review"><p>Lịch vừa thay đổi. Hãy tải và kiểm tra thông tin mới nhất trước khi tiếp tục. Lý do bạn nhập vẫn được giữ.</p><Button variant="outline" disabled={busy} onClick={() => void refresh()}>{refreshing ? 'Đang tải lịch…' : 'Tải lịch mới nhất'}</Button>{latest && allowed && <Button variant="outline" disabled={busy} onClick={() => { setObserved(latest); setLatest(undefined); mutations.send.reset(); mutations.cancel.reset(); }}>Tôi đã kiểm tra lịch mới</Button>}</div>}
        {!allowed && <p className="iw-info-note" role="status">Trạng thái hoặc thời gian hiện tại không còn cho phép thao tác này.</p>}
    </ModalContent></Modal>;
}
