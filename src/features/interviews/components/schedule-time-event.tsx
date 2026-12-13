'use client';

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { BriefcaseBusiness, ChevronRight, GripVertical, MapPin, Video } from 'lucide-react';
import { Tooltip } from '@/components/ui/tooltip';
import { canMoveInterview } from '../schedule-move';
import { dateLabel, displayStatus, interviewDuration, interviewModeLabel, timeLabel } from '../scheduling';
import type { RecruiterInterview } from '../types';
import type { InterviewIdentity } from '../services/interview-identities';
import { ScheduleAvatar, ScheduleStatus } from './schedule-shared';
import { ScheduleEventPreview } from './schedule-event-preview';
import { interviewCardContent, type InterviewAudience } from '../schedule-presentation';

export function ScheduleTimeEvent({ item, day, href, style, week, now, minuteHeight, movable, identity, tooltip, label, audience = 'recruiter' }: {
    item: RecruiterInterview; day: string; href: string; style: CSSProperties; week: boolean; now: number; minuteHeight: number; movable: boolean; identity?: InterviewIdentity; tooltip: ReactNode; label: string; audience?: InterviewAudience;
}) {
    const card = interviewCardContent(item, audience, identity);
    const name = card.title;
    const allowed = audience === 'recruiter' && movable && canMoveInterview(item, now);
    const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, isDragging } = useDraggable({ id: `${item.id}:${day}`, data: { item, minuteHeight }, disabled: !allowed });
    const title = audience === 'candidate' ? card.title : item.round?.trim() || 'Phỏng vấn ứng viên';
    const weekLink = <Link href={href} prefetch={false} className="iw-time-event-open iw-grid-card-open" aria-label={label} draggable={false}>
        <span className="iw-grid-card-time"><i aria-hidden="true" /><time>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}</time></span>
        <strong className={`iw-week-event-name${audience === 'candidate' ? ' iw-logo-title' : ''}`}>{audience === 'candidate' && <ScheduleAvatar name={card.avatarName} src={card.avatarUrl} company small />}<span>{name}</span></strong><span className="iw-grid-card-job">{card.subtitle}</span><span className="sr-only"><ScheduleStatus item={item} /></span>
    </Link>;
    return <article ref={setNodeRef} data-interview-id={item.id} className={`iw-time-event iw-recruiter-event iw-event-${displayStatus(item)}${week ? ' iw-week-event' : ' iw-day-event'}${isDragging ? ' iw-event-dragging' : ''}${allowed ? ' iw-event-movable' : ''}`}
        style={{ ...style, transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}>
        {week ? <ScheduleEventPreview item={item} href={href} identity={identity} audience={audience}>{weekLink}</ScheduleEventPreview> : <Tooltip content={tooltip}><Link href={href} className="iw-time-event-open iw-day-event-open" aria-label={label} draggable={false}>
                <span className="iw-day-event-time"><small>{dateLabel(item.startTime, { weekday: 'long' })}</small><strong>{dateLabel(item.startTime)}</strong><time>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}</time><small>{interviewDuration(item)}</small></span>
                <span className="iw-day-event-body">
                    <span className="iw-day-event-heading"><strong>{title}</strong><span className="iw-day-event-details">Xem chi tiết<ChevronRight size={14} aria-hidden="true" /></span></span>
                    <ScheduleStatus item={item} />
                    <span className="iw-day-event-facts">{(audience === 'recruiter' || item.round?.trim()) && <span><BriefcaseBusiness size={14} aria-hidden="true" />{audience === 'candidate' ? item.round : card.subtitle}</span>}<span>{item.mode === 'online' ? <Video size={14} aria-hidden="true" /> : <MapPin size={14} aria-hidden="true" />}{interviewModeLabel(item)}</span></span>
                    <span className="iw-day-event-person"><ScheduleAvatar name={card.avatarName} src={card.avatarUrl} company={audience === 'candidate'} small /><span><small>{audience === 'candidate' ? 'Doanh nghiệp' : 'Ứng viên'}</small><strong>{audience === 'candidate' ? card.subtitle : name}</strong></span></span>
                </span>
        </Link></Tooltip>}
        {allowed && <Tooltip content="Kéo để đổi thời gian"><button ref={setActivatorNodeRef} type="button" className="iw-event-drag-handle" {...attributes} {...listeners} aria-label={`Kéo để đổi lịch của ${name}`} aria-roledescription="Đổi thời gian phỏng vấn"><GripVertical size={17} aria-hidden="true" /></button></Tooltip>}
    </article>;
}
