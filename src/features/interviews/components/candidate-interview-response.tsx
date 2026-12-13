'use client';
import { useState } from 'react';
import { Modal, ModalContent } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { useCandidateInterviewResponse } from '../hooks/use-candidate-interviews';
import { dateLabel, timeLabel } from '../scheduling';
import type { CandidateInterview } from '../types';
import { CandidateInterviewError } from './candidate-interview-shared';
import { canRespondToInterview } from '../candidate-scheduling';
import { useScheduleClock } from '../hooks/use-schedule';

export function CandidateInterviewResponseDialog({ item, response, close, reload }: { item: CandidateInterview; response: 'accepted' | 'declined'; close: () => void; reload: () => Promise<unknown> }) {
    const mutation = useCandidateInterviewResponse(); const { toast } = useToast(); const now = useScheduleClock();
    const [reason, setReason] = useState(''); const [request, setRequest] = useState(() => ({ key: crypto.randomUUID(), version: item.version, revision: item.invitationRevision }));
    const [reviewed, setReviewed] = useState(false); const [refreshing, setRefreshing] = useState(false);
    const [reloadError, setReloadError] = useState<unknown>();
    const changed = request.version !== item.version || request.revision !== item.invitationRevision;
    const conflict = mutation.error && 'status' in mutation.error && mutation.error.status === 409;
    return <Modal open onOpenChange={open => { if (!open && !mutation.isPending) close(); }}><ModalContent className="ci-response-dialog" title={response === 'accepted' ? 'Xác nhận tham gia phỏng vấn' : 'Từ chối lời mời phỏng vấn'} description={item.jobTitle || 'Buổi phỏng vấn'}
        footer={<><Button variant="outline" disabled={mutation.isPending || refreshing} onClick={close}>Quay lại</Button><Button disabled={mutation.isPending || refreshing || !!conflict || changed || reviewed || !canRespondToInterview(item, now)} onClick={async () => {
            try { await mutation.mutateAsync({ id: item.id, key: request.key, input: { response, version: request.version, invitationRevision: request.revision, ...(response === 'declined' && reason.trim() ? { reason: reason.trim() } : {}) } }); toast({ title: response === 'accepted' ? 'Đã xác nhận tham gia phỏng vấn.' : 'Đã gửi phản hồi từ chối lời mời.' }); close(); } catch { /* Keep entered reason and observed versions for an explicit review. */ }
        }}>{mutation.isPending ? 'Đang gửi phản hồi…' : response === 'accepted' ? 'Xác nhận tham gia' : 'Gửi phản hồi'}</Button></>}>
        <dl className="ci-response-summary"><div><dt>Doanh nghiệp</dt><dd>{item.company?.name || 'Doanh nghiệp tuyển dụng'}</dd></div><div><dt>Thời gian</dt><dd>{dateLabel(item.startTime)} · {timeLabel(item.startTime)}–{timeLabel(item.endTime)} (GMT+7)</dd></div>{item.round && <div><dt>Vòng phỏng vấn</dt><dd>{item.round}</dd></div>}<div><dt>Hình thức</dt><dd>{item.mode === 'online' ? 'Trực tuyến' : 'Trực tiếp'}</dd></div></dl>
        {response === 'declined' ? <><label className="ci-reason-label" htmlFor="ci-decline-reason">Lý do từ chối <span>Không bắt buộc</span></label><Textarea id="ci-decline-reason" value={reason} onChange={event => { setReason(event.target.value); if (!conflict) { mutation.reset(); setRequest(previous => ({ ...previous, key: crypto.randomUUID() })); } }} rows={4} maxLength={500} disabled={mutation.isPending} placeholder="Chia sẻ lý do để nhà tuyển dụng có thêm thông tin…" /><p className="ci-character-count">{reason.length}/500 ký tự</p><p className="ci-response-note">Từ chối lời mời này không rút hồ sơ ứng tuyển của bạn.</p></> : <p className="ci-response-note">Nhà tuyển dụng sẽ nhận được phản hồi xác nhận của bạn.</p>}
        {mutation.error && <CandidateInterviewError error={mutation.error} />}
        {!!reloadError && <CandidateInterviewError error={reloadError} />}
        {(conflict || changed || reviewed) && <div className="ci-conflict-review"><p>Lịch có thể đã thay đổi. Nội dung lý do của bạn vẫn được giữ.</p><Button variant="outline" disabled={refreshing} onClick={async () => { setRefreshing(true); setReloadError(undefined); try { await reload(); setReviewed(true); mutation.reset(); } catch (error) { setReloadError(error); } finally { setRefreshing(false); } }}>{refreshing ? 'Đang tải lịch…' : 'Tải lịch mới nhất'}</Button>{reviewed && canRespondToInterview(item, now) && <Button variant="outline" onClick={() => { setRequest({ key: crypto.randomUUID(), version: item.version, revision: item.invitationRevision }); setReviewed(false); mutation.reset(); }}>Tôi đã kiểm tra lịch mới</Button>}</div>}
        {!canRespondToInterview(item, now) && <p className="ci-response-note" role="status">Lời mời không còn nhận phản hồi. Bạn có thể quay lại để xem trạng thái mới nhất.</p>}
    </ModalContent></Modal>;
}
