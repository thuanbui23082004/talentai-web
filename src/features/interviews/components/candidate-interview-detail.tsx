'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { interviewMeetingSchema } from '@/lib/api/recruiter-interview-schemas';
import { ApiError } from '@/lib/api';
import { useCandidateInterview } from '../hooks/use-candidate-interviews';
import { useInterviewIdentities } from '../hooks/use-interview-identities';
import { useScheduleClock } from '../hooks/use-schedule';
import { candidateCalendarReturnPath, canRespondToInterview } from '../candidate-scheduling';
import { dateLabel, localDay, resultLabels, timeLabel } from '../scheduling';
import { ScheduleAvatar, ScheduleLoading, ScheduleStatus } from './schedule-shared';
import { AddInterviewToCalendar, CandidateInterviewError, CandidateMeetingLink } from './candidate-interview-shared';
import { CandidateInterviewResponseDialog } from './candidate-interview-response';
import { interviewCardContent } from '../schedule-presentation';
import './schedule.css';
import './candidate-interviews.css';

export function CandidateInterviewDetail({ id }: { id: string }) {
    const query = useCandidateInterview(id); const params = useSearchParams(); const now = useScheduleClock();
    const identities = useInterviewIdentities();
    const [response, setResponse] = useState<'accepted' | 'declined' | null>(null); const [copied, setCopied] = useState('');
    const item = query.data;
    const back = <Link href={candidateCalendarReturnPath(params.get('returnTo'))} className="ci-back-link"><ArrowLeft size={16} aria-hidden="true" />Lịch phỏng vấn</Link>;
    if (query.isPending) return <div className="candidate-page interview-workspace ci-detail">{back}<ScheduleLoading /></div>;
    const accessLost = query.error instanceof ApiError && [401, 403, 404].includes(query.error.status);
    if (!item || accessLost) return <div className="candidate-page interview-workspace ci-detail">{back}<CandidateInterviewError error={query.error} retry={() => void query.refetch()} /></div>;
    const canRespond = canRespondToInterview(item, now); const meeting = interviewMeetingSchema.safeParse(item.meetingUrl);
    const card = interviewCardContent(item, 'candidate', identities.data?.[item.applicationId]);
    return <div className="candidate-page interview-workspace ci-detail">{back}<header className="ci-detail-heading"><ScheduleAvatar name={card.avatarName} src={card.avatarUrl} company /><div><p>{card.subtitle}</p><h1>{card.title}</h1>{item.round && <span>{item.round}</span>}</div><ScheduleStatus item={item} /></header>
        {query.isError && <CandidateInterviewError error={query.error} retry={() => void query.refetch()} />}
        <div className="ci-detail-grid"><div className="ci-detail-main"><section className="ci-detail-card"><h2>Thông tin buổi phỏng vấn</h2><div className="ci-detail-time"><p>{dateLabel(item.startTime, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</p><strong>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}</strong><span>Giờ Việt Nam · GMT+7{localDay(item.startTime) !== localDay(item.endTime) ? ` · Kết thúc ngày ${dateLabel(item.endTime)}` : ''}</span></div><dl className="ci-detail-facts"><div><dt>Hình thức</dt><dd>{item.mode === 'online' ? <>Trực tuyến</> : <>Trực tiếp</>}</dd></div>{item.interviewers?.length ? <div><dt>Người phỏng vấn</dt><dd>{item.interviewers.join(', ')}</dd></div> : null}<div><dt>{item.mode === 'online' ? 'Liên kết cuộc họp' : 'Địa điểm phỏng vấn'}</dt><dd className="ci-detail-location">{item.mode === 'online' ? <><span>{item.meetingUrl || 'Nhà tuyển dụng chưa cung cấp liên kết.'}</span>{meeting.success && <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(meeting.data); setCopied('Đã sao chép liên kết.'); } catch { setCopied('Hãy chọn và sao chép liên kết ở trên.'); } }}><Copy size={14} />Sao chép liên kết</Button>}<small role="status">{copied}</small></> : item.location || 'Nhà tuyển dụng chưa cung cấp địa điểm.'}</dd></div></dl></section>
            <section className="ci-detail-card"><h2>Lời nhắn từ nhà tuyển dụng</h2><p className="ci-preserve">{item.message || 'Không có lời nhắn kèm theo.'}</p></section>
            {item.result && <section className="ci-detail-card"><h2>Kết quả phỏng vấn</h2><p>{resultLabels[item.result]}</p></section>}
        </div><aside className="ci-response-aside"><section className="ci-detail-card"><h2>{canRespond ? 'Phản hồi lời mời' : 'Trạng thái cuộc hẹn'}</h2>{item.invitationRevision > 1 && <p className="ci-revision-note">Lời mời đã được cập nhật. Hãy kiểm tra ngày giờ mới nhất.</p>}
            {canRespond ? <><p className="ci-muted">Xác nhận để nhà tuyển dụng biết bạn sẽ tham gia buổi phỏng vấn này.</p><div className="ci-response-actions"><Button onClick={() => setResponse('accepted')}>Xác nhận tham gia</Button><Button variant="outline" onClick={() => setResponse('declined')}>Từ chối lời mời</Button></div></> : <><p className="ci-status-description">{item.status === 'cancelled' ? 'Buổi phỏng vấn đã được hủy.' : item.status === 'completed' ? 'Buổi phỏng vấn đã hoàn thành.' : item.invitationStatus === 'accepted' ? 'Bạn đã xác nhận tham gia buổi phỏng vấn.' : item.invitationStatus === 'declined' ? 'Bạn đã từ chối lời mời phỏng vấn này.' : 'Lời mời không còn nhận phản hồi.'}</p>{item.cancelReason && <p className="ci-preserve ci-muted">{item.cancelReason}</p>}{item.declineReason && <p className="ci-preserve ci-muted">Lý do: {item.declineReason}</p>}<div className="ci-response-actions"><CandidateMeetingLink item={item} now={now} /><AddInterviewToCalendar item={item} /></div></>}
            <p className="ci-response-note">Phản hồi lời mời không tự thay đổi trạng thái hồ sơ ứng tuyển.</p></section><section className="ci-detail-card ci-related"><h2>Liên quan đến lịch hẹn</h2><Link href={`/candidate/applications/${item.applicationId}`}>Hồ sơ ứng tuyển</Link>{item.jobId && <Link href={`/jobs/${item.jobId}`}>Thông tin vị trí</Link>}{item.company?.id && <Link href={`/companies/${item.company.id}`}>Thông tin doanh nghiệp</Link>}</section></aside></div>
        {response && <CandidateInterviewResponseDialog item={item} response={response} close={() => setResponse(null)} reload={async () => { const latest = await query.refetch({ throwOnError: true }); return latest.data; }} />}
    </div>;
}
