'use client';
import { AlertCircle, CalendarPlus, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { interviewMeetingSchema } from '@/lib/api/recruiter-interview-schemas';
import { candidateInterviewError, interviewCalendarFile } from '../candidate-scheduling';
import type { CandidateInterview } from '../types';

export function CandidateInterviewError({ error, retry }: { error: unknown; retry?: () => void }) { return <div className="ci-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><div><p>{candidateInterviewError(error)}</p>{retry && <Button variant="outline" onClick={retry}>Thử lại</Button>}</div></div>; }
export function CandidateMeetingLink({ item, now }: { item: CandidateInterview; now: number }) {
    const url = interviewMeetingSchema.safeParse(item.meetingUrl);
    if (item.mode !== 'online' || item.invitationStatus !== 'accepted' || item.status !== 'scheduled' || Date.parse(item.endTime) <= now || !url.success) return null;
    return <a className="ci-meeting-button" href={url.data} target="_blank" rel="noopener noreferrer"><Video size={16} aria-hidden="true" />Tham gia phỏng vấn</a>;
}
export function AddInterviewToCalendar({ item }: { item: CandidateInterview }) {
    if (item.status !== 'scheduled' || item.invitationStatus !== 'accepted') return null;
    return <Button variant="outline" onClick={() => {
        const url = URL.createObjectURL(new Blob([interviewCalendarFile(item)], { type: 'text/calendar;charset=utf-8' }));
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = `talentai-phong-van-${item.id}.ics`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}><CalendarPlus size={16} aria-hidden="true" />Thêm vào lịch</Button>;
}
