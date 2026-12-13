'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Copy, ExternalLink, Link2, Mail, MapPin, Phone, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import type { components } from '@/lib/api/generated/schema';
import { interviewMeetingSchema } from '@/lib/api/recruiter-interview-schemas';
import { dateLabel, displayStatus, interviewDuration, interviewModeLabel, interviewStatusLabels, localDay, resultLabels, timeLabel } from '../scheduling';
import type { RecruiterInterview } from '../types';
import { ScheduleError } from './schedule-shared';

type Applicant = components['schemas']['JobApplicant'];

function ContactField({ label, value, kind }: { label: string; value?: string; kind: 'email' | 'phone' }) {
    const { toast } = useToast();
    const Icon = kind === 'email' ? Mail : Phone;
    async function copy() {
        if (!value) return;
        try { await navigator.clipboard.writeText(value); toast({ title: `Đã sao chép ${label.toLocaleLowerCase('vi-VN')}.` }); }
        catch { toast({ title: 'Chưa thể sao chép. Hãy chọn và sao chép thông tin bên dưới.', variant: 'error' }); }
    }
    return <div className="iw-contact-field">
        <dt><Icon size={15} aria-hidden="true" />{label}</dt>
        {value && <Button variant="ghost" size="sm" aria-label={`Sao chép ${label.toLocaleLowerCase('vi-VN')}`} onClick={() => void copy()}>Sao chép</Button>}
        <dd>{value || (kind === 'email' ? 'Chưa có email' : 'Chưa có số điện thoại')}</dd>
    </div>;
}

export function ScheduleDetailInformation({ item, applicant, loading, error, retry }: {
    item: RecruiterInterview; applicant?: Applicant; loading: boolean; error: unknown; retry: () => void;
}) {
    const [copyStatus, setCopyStatus] = useState('');
    const meeting = interviewMeetingSchema.safeParse(item.meetingUrl);
    const date = dateLabel(item.startTime, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
    const status = displayStatus(item);
    async function copyMeeting() {
        if (!meeting.success) return;
        try { await navigator.clipboard.writeText(meeting.data); setCopyStatus('Đã sao chép liên kết.'); }
        catch { setCopyStatus('Chưa thể sao chép. Hãy chọn và sao chép liên kết ở trên.'); }
    }
    return <div className="iw-detail-columns">
        <div className="iw-detail-main">
            <section className="iw-detail-card iw-appointment-card" aria-labelledby="iw-appointment-title">
                <div className="iw-detail-section-heading"><h2 id="iw-appointment-title">Thông tin lịch hẹn</h2><span>Múi giờ Việt Nam (GMT+7)</span></div>
                <div className="iw-current-time">
                    <span className="iw-date-symbol"><CalendarDays size={22} aria-hidden="true" /></span>
                    <div className="iw-date-copy"><p>{date.charAt(0).toLocaleUpperCase('vi-VN') + date.slice(1)}</p><strong>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}<span> (GMT+7)</span></strong>
                        {localDay(item.startTime) !== localDay(item.endTime) && <small>Kết thúc ngày {dateLabel(item.endTime)}</small>}
                    </div>
                    <span className="iw-detail-duration">Thời lượng: {interviewDuration(item)}</span>
                </div>
                <dl className="iw-appointment-facts">
                    <div><dt>{item.mode === 'online' ? <Video size={15} aria-hidden="true" /> : <MapPin size={15} aria-hidden="true" />}Hình thức</dt><dd>{item.mode === 'online' ? interviewModeLabel(item) : 'Trực tiếp'}</dd></div>
                    <div><dt>Người phỏng vấn</dt><dd>{item.interviewers?.length ? item.interviewers.join(', ') : <span className="iw-unassigned">Chưa phân công</span>}</dd></div>
                    <div><dt>{item.mode === 'online' ? <Link2 size={15} aria-hidden="true" /> : <MapPin size={15} aria-hidden="true" />}{item.mode === 'online' ? 'Liên kết cuộc họp' : 'Địa điểm'}</dt><dd>{item.mode === 'online' ? <>
                        <span className="iw-meeting-url" title={item.meetingUrl}>{item.meetingUrl || 'Chưa có liên kết'}</span>
                        {meeting.success && <Button variant="outline" className="iw-copy-meeting" onClick={() => void copyMeeting()}><Copy size={14} aria-hidden="true" />Sao chép liên kết</Button>}
                        <span className="iw-copy-status" role="status">{copyStatus}</span>
                    </> : item.location || 'Chưa có địa điểm'}</dd></div>
                </dl>
                {item.declineReason && <div className="iw-response-note"><strong>Lý do ứng viên từ chối</strong><p className="iw-preserve">{item.declineReason}</p></div>}
                {item.cancelReason && <div className="iw-response-note"><strong>Lý do hủy lịch</strong><p className="iw-preserve">{item.cancelReason}</p></div>}
            </section>
            <section className="iw-detail-card iw-message-card"><div className="iw-detail-section-heading"><h2>{item.invitationStatus !== 'draft' ? 'Lời nhắn đã gửi' : 'Lời nhắn cho ứng viên'}</h2></div><div className="iw-message-body"><p className="iw-preserve">{item.message || 'Không có lời nhắn.'}</p></div></section>
        </div>
        <aside className="iw-detail-aside">
            <section className="iw-detail-card iw-candidate-card"><h2>Thông tin ứng viên</h2>
                {loading ? <p className="iw-section-description" role="status">Đang tải thông tin ứng viên…</p> : error ? <ScheduleError error={error} retry={retry} /> : <dl><ContactField label="Email" value={applicant?.email} kind="email" /><ContactField label="Số điện thoại" value={applicant?.phone} kind="phone" /></dl>}
                {applicant && !error && <Link href={`/recruiter/candidates/${item.applicationId}?from=job`} className="iw-candidate-link">Xem hồ sơ ứng tuyển<ExternalLink size={15} aria-hidden="true" /></Link>}
            </section>
            <section className="iw-detail-card iw-round-progress"><h2>Tiến độ vòng này</h2><ol>
                <li data-state={status === 'completed' ? 'complete' : status === 'cancelled' || status === 'declined' ? 'closed' : 'current'}><span className="iw-progress-dot" /><div><strong>{status === 'completed' ? 'Buổi phỏng vấn đã hoàn thành' : interviewStatusLabels[status]}</strong><p>{status === 'completed' ? `Kết thúc lúc ${timeLabel(item.endTime)}, ${dateLabel(item.endTime)}` : `Lịch hẹn ${dateLabel(item.startTime)}`}</p></div></li>
                <li data-state={item.result ? 'current' : 'waiting'}><span className="iw-progress-dot" /><div><strong>{item.result ? 'Đã có đánh giá phỏng vấn' : 'Chưa có đánh giá'}</strong><p>{item.result ? resultLabels[item.result] : item.status === 'cancelled' ? 'Lịch đã hủy không nhận đánh giá mới.' : 'Kết quả được ghi sau buổi phỏng vấn.'}</p></div></li>
            </ol></section>
        </aside>
    </div>;
}
