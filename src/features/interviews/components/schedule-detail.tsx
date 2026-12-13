'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Copy, FileText } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { CandidateAvatar } from '@/components/shared/candidate-avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { ScheduleActionDialog } from './schedule-action-dialog';
import { useSession } from '@/features/auth';
import { JobApplicantCvDialog } from '@/features/applications';
import { interviewMeetingSchema } from '@/lib/api/recruiter-interview-schemas';
import { useScheduleClock, useScheduleDetail, useScheduleMutations } from '../hooks/use-schedule';
import { addDays, canRecordResult, canSendInvitation, dateLabel, localDay, resultLabels, timeLabel } from '../scheduling';
import { calendarReturnPath } from '../schedule-navigation';
import { scheduleKeys } from '../schedule-query-keys';
import { readScheduleApplicant } from '../services/schedule-options';
import type { RecruiterInterview } from '../types';
import { JoinInterview, ScheduleError, ScheduleLoading, ScheduleStatus } from './schedule-shared';
import { ScheduleFormDialog } from './schedule-form';
import { InterviewHistory } from './schedule-history';
import './schedule.css';
import './schedule-detail-page.css';

function meetingPlatform(value?: string) {
    try {
        const host = new URL(value ?? '').hostname.toLowerCase();
        if (host === 'meet.google.com') return 'Google Meet';
        if (host === 'zoom.us' || host.endsWith('.zoom.us')) return 'Zoom';
        if (host === 'teams.microsoft.com' || host === 'teams.live.com') return 'Microsoft Teams';
    } catch { /* A missing meeting link has no platform label. */ }
    return 'Trực tuyến';
}

function ScheduleDetailContent({ id, onNextRound }: { id: string; onNextRound: (item: RecruiterInterview) => void }) {
    const query = useScheduleDetail(id); const actions = useScheduleMutations(); const { toast } = useToast(); const { user } = useSession(); const now = useScheduleClock();
    const [tab, setTab] = useState('information');
    const [dialog, setDialog] = useState<'edit' | 'send' | 'cancel' | null>(null); const [cv, setCv] = useState(false);
    const [result, setResult] = useState<keyof typeof resultLabels>(); const [note, setNote] = useState<string | undefined>();
    const [resultVersion, setResultVersion] = useState<number>(); const [copyStatus, setCopyStatus] = useState('');
    const applicant = useQuery({ queryKey: scheduleKeys.applicant(user?.id, query.data?.applicationId), queryFn: ({ signal }) => readScheduleApplicant(query.data!.applicationId, signal), enabled: !!query.data && user?.role === 'recruiter', retry: false });
    if (query.isPending) return <ScheduleLoading />;
    const accessLost = query.error instanceof ApiError && [401, 403, 404].includes(query.error.status);
    if (accessLost || !query.data) return <ScheduleError error={query.error} retry={() => void query.refetch()} />;
    const item = query.data, editable = item.status === 'scheduled'; const recordable = canRecordResult(item, now);
    const busy = actions.result.isPending;
    const selectedResult = result ?? item.result, resultNote = note ?? item.resultNote ?? '';
    const resultChanged = resultVersion !== undefined && resultVersion < item.version;
    const name = item.candidate?.fullName || applicant.data?.fullName || 'Ứng viên';
    const showDialog = (next: typeof dialog) => setDialog(next);
    const nextRoundAllowed = item.status !== 'cancelled' && !!applicant.data && ['shortlisted', 'interview_scheduled'].includes(applicant.data.status);
    const date = dateLabel(item.startTime, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
    const dateTitle = date.charAt(0).toLocaleUpperCase('vi-VN') + date.slice(1);
    const meeting = interviewMeetingSchema.safeParse(item.meetingUrl);
    async function saveResult() {
        if (!selectedResult) return;
        const version = resultVersion ?? item.version; setResultVersion(version);
        try { const saved = await actions.result.mutateAsync({ id, input: { version, result: selectedResult, note: resultNote } }); setResultVersion(saved.version); toast({ title: 'Đã lưu kết quả phỏng vấn.' }); } catch { /* Preserve the selected result and note for retry. */ }
    }
    async function reloadResult() {
        try {
            const latest = await query.refetch({ throwOnError: true });
            if (latest.data) { setResultVersion(latest.data.version); toast({ title: 'Đã tải lịch mới nhất. Kiểm tra thông tin trước khi lưu.' }); }
        } catch { toast({ title: 'Chưa tải được lịch mới. Nội dung đánh giá vẫn được giữ.', variant: 'error' }); }
    }
    return <div className="iw-detail-content">{query.isError && <ScheduleError error={query.error} retry={() => void query.refetch()} />}
        <header className="iw-detail-header"><div className="iw-detail-identity"><CandidateAvatar name={name} src={applicant.data?.avatarUrl} className="iw-detail-avatar" /><div><div className="iw-detail-name"><h1>{name}</h1><ScheduleStatus item={item} /></div><p>{item.jobTitle || 'Vị trí tuyển dụng'}{item.round?.trim() ? ` · ${item.round}` : ''}</p></div></div>
            <div className="iw-page-actions"><JoinInterview item={item} />{recordable && tab !== 'result' && <Button onClick={() => setTab('result')}>{item.result ? 'Xem đánh giá' : 'Ghi đánh giá'}</Button>}{canSendInvitation(item) && Date.parse(item.startTime) > now && <Button disabled={busy} onClick={() => showDialog('send')}>{item.invitationStatus === 'draft' ? 'Gửi lời mời' : 'Gửi lại lời mời'}</Button>}{applicant.data?.resumeId && <Button variant="outline" onClick={() => setCv(true)}><FileText size={15} />Xem CV</Button>}{editable && <Button variant="outline" disabled={busy} onClick={() => showDialog('edit')}>Đổi lịch</Button>}{nextRoundAllowed && <Button variant="outline" disabled={busy} onClick={() => onNextRound(item)}>Tạo vòng tiếp theo</Button>}{editable && <Button variant="ghost" className="iw-cancel-action" disabled={busy} onClick={() => showDialog('cancel')}>Hủy lịch</Button>}</div>
        </header>
        <Tabs value={tab} onValueChange={value => setTab(String(value))} className="iw-detail-tabs-root">
            <TabsList className="iw-page-tabs" aria-label="Thông tin buổi phỏng vấn"><TabsTrigger value="information">Thông tin</TabsTrigger><TabsTrigger value="result">Đánh giá & ghi chú</TabsTrigger><TabsTrigger value="history">Lịch sử</TabsTrigger></TabsList>
            <TabsContent value="information" className="iw-page-tab-content"><div className="iw-detail-columns"><div className="iw-detail-main">
                <section className="iw-detail-card"><h2>Thông tin lịch hẹn</h2><div className="iw-current-time"><p>{dateTitle}</p><strong>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}{localDay(item.startTime) !== localDay(item.endTime) ? ` · ${dateLabel(item.endTime)}` : ''}<span> (GMT+7)</span></strong></div>
                    <dl className="iw-appointment-facts"><div><dt>Hình thức</dt><dd>{item.mode === 'online' ? `Trực tuyến${meetingPlatform(item.meetingUrl) !== 'Trực tuyến' ? ` · ${meetingPlatform(item.meetingUrl)}` : ''}` : 'Trực tiếp'}</dd></div><div><dt>Người phỏng vấn</dt><dd>{item.interviewers?.length ? item.interviewers.join(', ') : 'Chưa phân công'}</dd></div><div><dt>{item.mode === 'online' ? 'Liên kết cuộc họp' : 'Địa điểm'}</dt><dd>{item.mode === 'online' ? <><span className="iw-meeting-url">{item.meetingUrl || 'Chưa có liên kết'}</span>{meeting.success && <Button variant="outline" className="iw-copy-meeting" onClick={async () => { try { await navigator.clipboard.writeText(meeting.data); setCopyStatus('Đã sao chép liên kết.'); } catch { setCopyStatus('Chưa thể sao chép. Hãy chọn và sao chép liên kết ở trên.'); } }}><Copy size={14} />Sao chép liên kết</Button>}<span className="iw-copy-status" role="status">{copyStatus}</span></> : item.location || 'Chưa có địa điểm'}</dd></div></dl>
                    {item.declineReason && <div className="iw-response-note"><strong>Lý do ứng viên từ chối</strong><p className="iw-preserve">{item.declineReason}</p></div>}{item.cancelReason && <div className="iw-response-note"><strong>Lý do hủy lịch</strong><p className="iw-preserve">{item.cancelReason}</p></div>}
                </section>
                <section className="iw-detail-card iw-message-card"><h2>{item.invitationStatus !== 'draft' ? 'Lời nhắn đã gửi' : 'Lời nhắn cho ứng viên'}</h2><p className="iw-preserve">{item.message || 'Không có lời nhắn.'}</p></section>
            </div><aside className="iw-detail-card iw-candidate-card"><h2>Thông tin ứng viên</h2>{applicant.isPending ? <p className="iw-section-description" role="status">Đang tải thông tin ứng viên…</p> : applicant.isError ? <ScheduleError error={applicant.error} retry={() => void applicant.refetch()} /> : <dl><div><dt>Email</dt><dd>{applicant.data.email || 'Chưa có email'}</dd></div><div><dt>Số điện thoại</dt><dd>{applicant.data.phone || 'Chưa có số điện thoại'}</dd></div></dl>}{applicant.data && <Link href={`/recruiter/candidates/${item.applicationId}?from=job`} className="iw-candidate-link">Xem hồ sơ ứng tuyển</Link>}</aside></div></TabsContent>
            <TabsContent value="result" className="iw-page-tab-content"><section className="iw-detail-card iw-evaluation"><h2>Đánh giá sau phỏng vấn</h2><p className="iw-section-description">Chỉ nhà tuyển dụng có quyền mới xem được</p>
                <p className="iw-result-rule">Kết quả được lưu nội bộ và không tự thay đổi trạng thái hồ sơ ứng tuyển.</p>
                {!recordable && <p className="iw-info-note">{item.status === 'cancelled' ? 'Buổi phỏng vấn đã bị hủy.' : 'Bạn có thể ghi kết quả khi ứng viên đã xác nhận và buổi phỏng vấn đã kết thúc.'}</p>}
                <form onSubmit={event => { event.preventDefault(); void saveResult(); }}><fieldset disabled={busy || !recordable}><legend>Quyết định đánh giá</legend><div className="iw-evaluation-options">{(Object.keys(resultLabels) as (keyof typeof resultLabels)[]).map(value => <label className="iw-evaluation-option" data-checked={selectedResult === value} key={value}><span className="iw-evaluation-radio"><input type="radio" name={`result-${id}`} value={value} checked={selectedResult === value} aria-checked={selectedResult === value} onChange={() => { setResult(value); setResultVersion(previous => previous ?? item.version); actions.result.reset(); }} /></span><span><strong>{resultLabels[value]}</strong><small>{value === 'passed' ? 'Đáp ứng yêu cầu của vòng phỏng vấn.' : value === 'failed' ? 'Chưa đáp ứng yêu cầu ở thời điểm hiện tại.' : 'Cần thêm thông tin hoặc một vòng trao đổi.'}</small></span></label>)}</div>
                    <label className="iw-note-label" htmlFor={`iw-result-note-${id}`}>Ghi chú nội bộ</label><Textarea id={`iw-result-note-${id}`} rows={6} maxLength={2000} placeholder="Nhận xét chuyên môn, kỹ năng, điểm cần trao đổi ở vòng tiếp theo…" value={resultNote} onChange={event => { setNote(event.target.value); setResult(previous => previous ?? item.result); setResultVersion(previous => previous ?? item.version); actions.result.reset(); }} /><p className="iw-note-count">{resultNote.length}/2.000 ký tự</p>
                </fieldset>
                    <div className="iw-result-feedback" aria-live="polite">{actions.result.isSuccess && <p role="status">Đã lưu kết quả phỏng vấn.</p>}{actions.result.error && <ScheduleError error={actions.result.error} retry={() => void reloadResult()} />}{resultChanged && !actions.result.error && <div className="iw-version-review"><p>Lịch vừa thay đổi. Hãy tải lại và kiểm tra trước khi lưu đánh giá.</p><Button type="button" variant="outline" onClick={() => void reloadResult()}>Tải lịch mới nhất</Button></div>}</div><div className="iw-result-submit"><Button type="submit" disabled={!selectedResult || busy || !recordable || resultChanged}>{actions.result.isPending ? 'Đang lưu…' : 'Lưu kết quả'}</Button></div>
                </form>
            </section></TabsContent>
            <TabsContent value="history" className="iw-page-tab-content"><InterviewHistory item={item} /></TabsContent>
        </Tabs>
        {dialog === 'edit' && <ScheduleFormDialog item={item} day={localDay(item.startTime)} close={() => setDialog(null)} />}
        {(dialog === 'send' || dialog === 'cancel') && <ScheduleActionDialog item={item} action={dialog} close={() => setDialog(null)} reload={async () => (await query.refetch({ throwOnError: true })).data} />}
        {cv && applicant.data && <JobApplicantCvDialog item={applicant.data} onClose={() => setCv(false)} />}
    </div>;
}

export function ScheduleDetailPage({ id }: { id: string }) {
    const params = useSearchParams(); const [next, setNext] = useState<RecruiterInterview>();
    const today = localDay(new Date().toISOString()); const nextDay = next ? addDays(localDay(next.endTime), 1) : today;
    return <div className="interview-workspace iw-detail-page"><Link href={calendarReturnPath(params.get('returnTo'))} className="iw-back-link"><ArrowLeft size={16} aria-hidden="true" />Lịch phỏng vấn</Link><ScheduleDetailContent key={id} id={id} onNextRound={setNext} />{next && <ScheduleFormDialog day={nextDay < today ? today : nextDay} applicationId={next.applicationId} jobId={next.jobId} close={() => setNext(undefined)} />}</div>;
}
