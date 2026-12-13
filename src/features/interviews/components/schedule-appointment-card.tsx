import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { dateLabel, displayStatus, interviewDuration, interviewModeLabel, localDay, timeLabel } from '../scheduling';
import type { RecruiterInterview } from '../types';
import type { InterviewIdentity } from '../services/interview-identities';
import { ScheduleAvatar, ScheduleStatus } from './schedule-shared';

export function ScheduleAppointmentCard({ item, href, identity }: { item: RecruiterInterview; href: string; identity?: InterviewIdentity }) {
    const name = item.candidate?.fullName || 'Ứng viên';
    const round = item.round?.trim();
    return <article className={`iw-appointment iw-rich-appointment iw-event-${displayStatus(item)}`}>
        <Link className="iw-appointment-open iw-rich-appointment-open" href={href} aria-label={`Xem chi tiết ${name}, ${timeLabel(item.startTime)}–${timeLabel(item.endTime)}`}>
            <span className="iw-rich-time"><time dateTime={item.startTime}>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}</time><small>{interviewDuration(item)}</small>{localDay(item.startTime) !== localDay(item.endTime) && <small>Đến {dateLabel(item.endTime).slice(0, 5)}</small>}</span>
            <span className="iw-rich-person"><ScheduleAvatar name={name} src={identity?.avatarUrl} small /><strong>{name}</strong></span>
            {round && round.toLocaleLowerCase('vi') !== 'phỏng vấn' && <span className="iw-rich-round">{round}</span>}
            <span className="iw-rich-role">{item.jobTitle || 'Vị trí tuyển dụng'}</span>
            <span className="iw-rich-mode">{interviewModeLabel(item)}</span>
            <ScheduleStatus item={item} /><ChevronRight className="iw-rich-chevron" size={17} aria-hidden="true" />
        </Link>
    </article>;
}
