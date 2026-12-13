'use client';

import { useRef, useState, type ReactElement } from 'react';
import Link from 'next/link';
import { Popover } from '@base-ui/react/popover';
import { useDndContext } from '@dnd-kit/core';
import { Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { interviewMeetingSchema } from '@/lib/api/recruiter-interview-schemas';
import { dateLabel, interviewDuration, interviewModeLabel, localDay, timeLabel } from '../scheduling';
import type { RecruiterInterview } from '../types';
import type { InterviewIdentity } from '../services/interview-identities';
import { interviewCardContent, type InterviewAudience } from '../schedule-presentation';
import { ScheduleAvatar, ScheduleStatus } from './schedule-shared';
import './schedule-grid-cards.css';

/** Preview uses the loaded calendar snapshot; it never fetches per event. */
export function ScheduleEventPreview({ item, href, identity, children, audience = 'recruiter' }: {
    item: RecruiterInterview; href: string; identity?: InterviewIdentity; children: ReactElement; audience?: InterviewAudience;
}) {
    const [open, setOpen] = useState(false);
    const [feedback, setFeedback] = useState('');
    const returningFocus = useRef(false);
    const { active } = useDndContext();
    const card = interviewCardContent(item, audience, identity);
    const meeting = interviewMeetingSchema.safeParse(item.meetingUrl);
    async function copyMeeting() {
        if (!meeting.success) return;
        try { await navigator.clipboard.writeText(meeting.data); setFeedback('Đã sao chép liên kết.'); }
        catch { setFeedback('Chưa thể sao chép. Hãy mở chi tiết để xem liên kết.'); }
    }
    return <Popover.Root open={open && !active} onOpenChange={(next, details) => { if (!next && details.reason === 'escape-key') returningFocus.current = true; setOpen(next && !active); if (!next) setFeedback(''); }}>
        <Popover.Trigger nativeButton={false} role="link" render={children} openOnHover delay={250} closeDelay={180} onFocus={() => { if (returningFocus.current) { returningFocus.current = false; return; } if (!active) setOpen(true); }} onBlur={() => { if (!open) returningFocus.current = false; }} />
        <Popover.Portal><Popover.Positioner side="right" align="start" sideOffset={10} collisionPadding={12} className="interview-workspace iw-event-preview-positioner">
            <Popover.Popup className="iw-event-preview" initialFocus={false}>
                <header className="iw-event-preview-person"><ScheduleAvatar name={card.avatarName} src={card.avatarUrl} company={audience === 'candidate'} small /><div><Popover.Title>{card.title}</Popover.Title><p>{card.subtitle}</p></div></header>
                <ScheduleStatus item={item} />
                <dl className="iw-event-preview-facts">
                    <div><dt>{dateLabel(item.startTime, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })} · GMT+7</dt><dd>{timeLabel(item.startTime)}–{timeLabel(item.endTime)} <small>· {interviewDuration(item)}</small>{localDay(item.startTime) !== localDay(item.endTime) && <small className="iw-preview-end-date">Đến ngày {dateLabel(item.endTime)}</small>}</dd></div>
                    <div><dt>Hình thức</dt><dd className="iw-preview-mode"><span>{interviewModeLabel(item)}</span>{audience === 'recruiter' && item.mode === 'online' && meeting.success && <Button variant="outline" className="iw-preview-copy" aria-label="Sao chép liên kết" onClick={() => void copyMeeting()}><Copy size={13} aria-hidden="true" />Chép link</Button>}</dd></div>
                    {item.round?.trim() && <div><dt>Vòng phỏng vấn</dt><dd>{item.round}</dd></div>}
                </dl>
                <p role="status" className="iw-preview-feedback">{feedback}</p>
                <Link href={href} prefetch={false} className="iw-preview-detail">Xem chi tiết<ExternalLink size={14} aria-hidden="true" /></Link>
            </Popover.Popup>
        </Popover.Positioner></Popover.Portal>
    </Popover.Root>;
}
