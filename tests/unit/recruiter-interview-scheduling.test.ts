import { describe, expect, it } from 'vitest';
import { mockRecruiterInterviews } from '@/mocks/fixtures/recruiter-interviews';
import { addDays, canRecordResult, canSendInvitation, interviewDuration, interviewModeLabel, layoutDay, localInputToISO, matchesDay, mergeInterviewSnapshots, toLocalInput, visibleRange } from '@/features/interviews/scheduling';
import { recruiterInterviewCreateSchema, recruiterInterviewUpdateSchema } from '@/lib/api/recruiter-interview-schemas';
import { scheduleFormSchema } from '@/features/interviews/schemas/schedule-form';
import { calendarReturnPath, interviewDetailHref } from '@/features/interviews/schedule-navigation';

describe('interview scheduling and timezones', () => {
    it('describes real duration and meeting platforms without mistaking lookalike hosts', () => {
        const item = { ...mockRecruiterInterviews[0], startTime: '2026-12-11T15:43:00Z', endTime: '2026-12-11T15:45:00Z' };
        expect(interviewDuration(item)).toBe('2 phút');
        expect(interviewModeLabel({ ...item, meetingUrl: 'https://meet.google.com/abc' })).toBe('Trực tuyến · Google Meet');
        expect(interviewModeLabel({ ...item, meetingUrl: 'https://company.zoom.us/j/123' })).toBe('Trực tuyến · Zoom');
        expect(interviewModeLabel({ ...item, meetingUrl: 'https://teams.microsoft.com/l/meetup' })).toBe('Trực tuyến · Microsoft Teams');
        expect(interviewModeLabel({ ...item, meetingUrl: 'https://meet.google.com.example.test' })).toBe('Trực tuyến');
        expect(interviewModeLabel({ ...item, meetingUrl: 'invalid' })).toBe('Trực tuyến');
        expect(interviewModeLabel({ ...item, mode: 'offline', location: 'Phòng họp A, Hà Nội' })).toBe('Trực tiếp · Phòng họp A, Hà Nội');
    });
    it('converts wall times to UTC and back without using the browser timezone', () => {
        expect(localInputToISO('2027-01-15T09:00', 'Asia/Ho_Chi_Minh')).toBe('2027-01-15T02:00:00.000Z');
        expect(localInputToISO('2027-01-15T09:00', 'Asia/Tokyo')).toBe('2027-01-15T00:00:00.000Z');
        expect(toLocalInput('2027-01-15T18:30:00Z')).toBe('2027-01-16T01:30');
        expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    });
    it('uses calendar boundaries across years and leap months', () => {
        expect(visibleRange('2026-12-31', 'week')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
        expect(visibleRange('2028-02-12', 'agenda')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    });
    it('shows overnight events on both days but excludes an exact midnight ending', () => {
        const item = { ...mockRecruiterInterviews[0], startTime: '2026-12-12T16:30:00Z', endTime: '2026-12-12T18:00:00Z' };
        expect(matchesDay(item, '2026-12-12')).toBe(true); expect(matchesDay(item, '2026-12-13')).toBe(true);
        expect(matchesDay({ ...item, endTime: '2026-12-12T17:00:00Z' }, '2026-12-13')).toBe(false);
    });
    it('lays out simultaneous interviews in separate columns and resets after a group', () => {
        const base = mockRecruiterInterviews[0];
        const rows = [
            { ...base, id: 'a', startTime: '2026-12-14T02:00:00Z', endTime: '2026-12-14T03:00:00Z' },
            { ...base, id: 'b', startTime: '2026-12-14T02:30:00Z', endTime: '2026-12-14T03:30:00Z' },
            { ...base, id: 'c', startTime: '2026-12-14T07:00:00Z', endTime: '2026-12-14T08:00:00Z' },
        ];
        expect(layoutDay(rows, '2026-12-14').map(event => [event.column, event.columns])).toEqual([[0, 2], [1, 2], [0, 1]]);
    });
    it('allocates columns for short cards by their visible height without changing appointment times', () => {
        const base = mockRecruiterInterviews[0];
        const rows = [
            { ...base, id: 'a', startTime: '2026-12-11T15:43:00Z', endTime: '2026-12-11T15:45:00Z' },
            { ...base, id: 'b', startTime: '2026-12-11T15:46:00Z', endTime: '2026-12-11T15:48:00Z' },
            { ...base, id: 'c', startTime: '2026-12-11T16:25:00Z', endTime: '2026-12-11T17:10:00Z' },
        ];
        const laidOut = layoutDay(rows, '2026-12-11', 36 / (56 / 60));
        expect(laidOut.map(event => [event.column, event.columns])).toEqual([[0, 2], [1, 2], [0, 1]]);
        expect(laidOut[0].end - laidOut[0].start).toBe(2);
        expect(laidOut[2].end).toBe(1440);
        expect(rows[0].endTime).toBe('2026-12-11T15:45:00Z');
    });
    it('keeps calendar state in a detail URL while rejecting external return targets', () => {
        const back = '/recruiter/interviews?view=week&date=2026-12-11&filter=accepted&jobId=abc&from=2026-12-10&to=2026-12-20&q=Anh&interview=old&create=1';
        const target = new URL(interviewDetailHref('test-id', back), 'https://talentai.test');
        expect(target.pathname).toBe('/recruiter/interviews/test-id');
        expect(target.searchParams.get('returnTo')).toBe('/recruiter/interviews?date=2026-12-11&view=week&filter=accepted&jobId=abc&from=2026-12-10&to=2026-12-20&q=Anh');
        for (const value of ['https://evil.test/recruiter/interviews?view=week', '//evil.test/recruiter/interviews?view=day', '/recruiter/interviews/123?view=day', '/recruiter/interviews?returnTo=https://evil.test']) expect(calendarReturnPath(value)).toBe('/recruiter/interviews');
    });
    it('only permits results after an accepted interview has ended and limits resend', () => {
        const base = { ...mockRecruiterInterviews[0], invitationStatus: 'accepted' as const };
        expect(canRecordResult(base, Date.parse(base.endTime) - 1)).toBe(false);
        expect(canRecordResult(base, Date.parse(base.endTime))).toBe(true);
        expect(canRecordResult({ ...base, invitationStatus: 'pending' }, Date.parse(base.endTime))).toBe(false);
        expect(canSendInvitation(base)).toBe(false);
        expect(canSendInvitation({ ...base, invitationStatus: 'draft' })).toBe(true);
    });
    it('retains confirmed versions when an older CDC projection arrives', () => {
        const old = mockRecruiterInterviews[0]; const confirmed = { ...old, version: 3, status: 'cancelled' as const };
        expect(mergeInterviewSnapshots([confirmed], [old])).toEqual([confirmed]);
        expect(mergeInterviewSnapshots([confirmed], [{ ...old, version: 4 }])[0].version).toBe(4);
        expect(mergeInterviewSnapshots([confirmed], [])).toEqual([]);
    });
    it('requires version and validates the meeting, venue and time order', () => {
        const item = mockRecruiterInterviews[0];
        const input = { applicationId: item.applicationId, startTime: item.startTime, endTime: item.endTime, mode: 'online', meetingUrl: 'https://meet.google.com/test' };
        expect(recruiterInterviewCreateSchema.safeParse(input).success).toBe(true);
        expect(recruiterInterviewCreateSchema.safeParse({ ...input, meetingUrl: '' }).success).toBe(false);
        expect(recruiterInterviewCreateSchema.safeParse({ ...input, meetingUrl: 'javascript:alert(1)' }).success).toBe(false);
        expect(recruiterInterviewCreateSchema.safeParse({ ...input, mode: 'offline' }).success).toBe(false);
        expect(recruiterInterviewCreateSchema.safeParse({ ...input, endTime: item.startTime }).success).toBe(false);
        expect(recruiterInterviewUpdateSchema.safeParse({ round: 'New round' }).success).toBe(false);
    });
    it('reports missing form fields without throwing for an empty meeting link', () => {
        const result = scheduleFormSchema.safeParse({ jobId: '', applicationId: '', round: '', start: '2027-01-15T09:00', end: '2027-01-15T10:00', timezone: 'Asia/Ho_Chi_Minh', mode: 'online', meetingUrl: '', location: '', interviewers: [], message: '' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.error.issues.map(issue => issue.path[0])).toEqual(expect.arrayContaining(['jobId', 'applicationId', 'round', 'meetingUrl']));
    });
});
