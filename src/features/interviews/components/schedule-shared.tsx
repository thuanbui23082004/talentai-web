'use client';
import type { ReactNode } from 'react';
import { AlertCircle, LoaderCircle, RefreshCw, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CandidateAvatar } from '@/components/shared/candidate-avatar';
import { interviewMeetingSchema } from '@/lib/api/recruiter-interview-schemas';
import { displayStatus, interviewMessage, interviewStatusLabels } from '../scheduling';
import type { RecruiterInterview } from '../types';
import { useScheduleClock } from '../hooks/use-schedule';

export function ScheduleStatus({ item }: { item: RecruiterInterview }) {
    const status = displayStatus(item);
    return <span className={`iw-status iw-status-${status}`}>{interviewStatusLabels[status]}</span>;
}
export function ScheduleAvatar({ name, src, small = false, company = false }: { name?: string; src?: string; small?: boolean; company?: boolean }) {
    return <CandidateAvatar name={name || 'Chưa có ảnh'} src={src} className={`iw-avatar${small ? ' iw-avatar-small' : ''}${company ? ' iw-company-logo' : ''}`} />;
}
export function InterviewerAvatars({ names = [] }: { names?: string[] }) {
    return <span className="iw-people" aria-label={`Người phỏng vấn: ${names.join(', ') || 'Chưa phân công'}`}>
        {names.slice(0, 3).map((name, index) => <span key={name + index} title={name}><ScheduleAvatar name={name} small /></span>)}
        {names.length > 3 && <span className="iw-more-people">+{names.length - 3}</span>}
    </span>;
}
export function JoinInterview({ item, compact = false }: { item: RecruiterInterview; compact?: boolean }) {
    const now = useScheduleClock();
    const url = interviewMeetingSchema.safeParse(item.meetingUrl);
    if (item.mode !== 'online' || item.status !== 'scheduled' || item.invitationStatus !== 'accepted' || Date.parse(item.endTime) <= now || !url.success) return null;
    return <a className={`iw-join${compact ? ' iw-join-compact' : ''}`} href={url.data} target="_blank" rel="noopener noreferrer"><Video size={15} aria-hidden="true" />Tham gia họp</a>;
}
export function ScheduleError({ error, retry }: { error: unknown; retry?: () => void }) {
    return <div className="iw-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><div><p>{interviewMessage(error)}</p>{retry && <Button type="button" size="sm" variant="outline" onClick={retry}><RefreshCw size={14} />Thử lại</Button>}</div></div>;
}
export function ScheduleEmpty({ children, action, filtered = false, clear, compact = false }: { children?: ReactNode; action?: () => void; filtered?: boolean; clear?: () => void; compact?: boolean }) {
    return <div className={`iw-empty${compact ? ' iw-grid-empty' : ''}`} role="status"><h3>{filtered ? 'Không có lịch phù hợp' : 'Chưa có lịch phỏng vấn'}</h3>{children && <p>{children}</p>}{filtered && clear ? <Button variant="outline" onClick={clear}>Xóa bộ lọc</Button> : action && <Button onClick={action}>Đặt lịch</Button>}</div>;
}
export function ScheduleLoading() { return <div className="iw-loading" role="status"><LoaderCircle className="animate-spin" size={20} aria-hidden="true" /><span>Đang tải lịch phỏng vấn…</span></div>; }
