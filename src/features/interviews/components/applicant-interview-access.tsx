'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { useApplicationInterviews, useScheduleClock } from '../hooks/use-schedule';
import { dateLabel, interviewModeLabel, localDay, resultLabels, timeLabel } from '../scheduling';
import { ScheduleStatus } from './schedule-shared';
import type { RecruiterInterview } from '../types';
import './schedule.css';
import './applicant-interview-access.css';

export function ApplicantInterviewAccess({ applicationId }: { applicationId: string }) {
    const query = useApplicationInterviews(applicationId);
    const now = useScheduleClock(); const [open, setOpen] = useState(false);
    if (query.isPending) return <Button variant="outline" className="ia-interview-access" aria-label="Đang tải lịch phỏng vấn…" disabled><span role="status">Đang tải lịch phỏng vấn…</span></Button>;
    if (query.isError) return <div className="ia-interview-access-error" role="alert"><p>Chưa tải được lịch phỏng vấn.</p><Button variant="outline" size="sm" onClick={() => void query.refetch()}>Thử lại</Button></div>;
    const upcoming = (item: RecruiterInterview) => item.status === 'scheduled' && item.invitationStatus !== 'declined' && Date.parse(item.endTime) > now;
    const items = [...query.data.items].sort((a, b) => upcoming(a) !== upcoming(b) ? upcoming(a) ? -1 : 1 : upcoming(a) ? Date.parse(a.startTime) - Date.parse(b.startTime) : Date.parse(b.startTime) - Date.parse(a.startTime));
    if (!items.length) return null;
    const label = <><CalendarDays size={16} aria-hidden="true" /><span>Xem lịch phỏng vấn</span></>;
    if (items.length === 1) return <Link href={`/recruiter/interviews/${items[0].id}`} prefetch={false} className="ia-interview-access">{label}</Link>;
    return <>
        <Button variant="outline" className="ia-interview-access" onClick={() => setOpen(true)}>{label}</Button>
        <Modal open={open} onOpenChange={setOpen}><ModalContent title="Lịch phỏng vấn của ứng viên" description="Chọn buổi để xem thời gian, hình thức và kết quả." className="ia-interview-dialog">
            <ol className="ia-interview-list">{items.map(item => <li key={item.id}><Link href={`/recruiter/interviews/${item.id}`} prefetch={false} onClick={() => setOpen(false)}>
                <div className="ia-interview-heading"><strong>{item.round?.trim() || 'Buổi phỏng vấn'}</strong><ScheduleStatus item={item} /></div>
                <p>{dateLabel(item.startTime)} · {timeLabel(item.startTime)}–{timeLabel(item.endTime)} (GMT+7){localDay(item.startTime) !== localDay(item.endTime) ? ` · Kết thúc ngày ${dateLabel(item.endTime)}` : ''}</p>
                <span className="ia-interview-mode">{interviewModeLabel(item)}</span>
                {item.result && <span className="ia-interview-result">Kết quả: {resultLabels[item.result]}</span>}
                <ChevronRight className="ia-interview-chevron" size={17} aria-hidden="true" />
            </Link></li>)}</ol>
        </ModalContent></Modal>
    </>;
}
