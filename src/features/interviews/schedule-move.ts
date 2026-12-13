import { INTERVIEW_TIMEZONE } from '@/lib/api/recruiter-interview-schemas';
import { localInputToISO } from './scheduling';
import type { RecruiterInterview } from './types';

export type InterviewMove = { item: RecruiterInterview; startTime: string; endTime: string };

export function canMoveInterview(item: RecruiterInterview, now: number) {
    return item.status === 'scheduled' && !item.result && Date.parse(item.startTime) > now;
}

/** The grid is always GMT+7. Preserve the real duration, including seconds and overnight endings. */
export function proposeInterviewMove(item: RecruiterInterview, day: string, minutes: number): InterviewMove {
    const snapped = Math.max(0, Math.min(1425, Math.round(minutes / 15) * 15));
    const startTime = localInputToISO(`${day}T${String(Math.floor(snapped / 60)).padStart(2, '0')}:${String(snapped % 60).padStart(2, '0')}`, INTERVIEW_TIMEZONE);
    return { item, startTime, endTime: new Date(Date.parse(startTime) + Date.parse(item.endTime) - Date.parse(item.startTime)).toISOString() };
}

export function moveConflict(move: InterviewMove, items: RecruiterInterview[]) {
    if (move.item.invitationStatus === 'draft') return false;
    return items.some(other => other.id !== move.item.id && other.applicationId === move.item.applicationId && other.status === 'scheduled'
        && !['draft', 'declined'].includes(other.invitationStatus) && Date.parse(other.startTime) < Date.parse(move.endTime) && Date.parse(other.endTime) > Date.parse(move.startTime));
}

export function sameInterviewTime(move: InterviewMove) {
    return Date.parse(move.startTime) === Date.parse(move.item.startTime) && Date.parse(move.endTime) === Date.parse(move.item.endTime);
}
