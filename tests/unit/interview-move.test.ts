import { describe, expect, it } from 'vitest';
import { mockRecruiterInterviews } from '@/mocks/fixtures/recruiter-interviews';
import { canMoveInterview, moveConflict, proposeInterviewMove, sameInterviewTime } from '@/features/interviews/schedule-move';

const now = Date.parse('2026-12-12T03:00:00Z');
const item = mockRecruiterInterviews[2];

describe('calendar rescheduling', () => {
    it('permits future active interviews and blocks started, completed, cancelled or evaluated appointments', () => {
        for (const invitationStatus of ['draft', 'pending', 'accepted', 'declined'] as const) expect(canMoveInterview({ ...item, invitationStatus }, now)).toBe(true);
        expect(canMoveInterview(item, Date.parse(item.startTime))).toBe(false);
        expect(canMoveInterview({ ...item, status: 'completed' }, now)).toBe(false);
        expect(canMoveInterview({ ...item, status: 'cancelled' }, now)).toBe(false);
        expect(canMoveInterview({ ...item, result: 'passed' }, now)).toBe(false);
    });
    it('snaps to 15 minutes in the GMT+7 grid and preserves exact duration across midnight', () => {
        const short = { ...item, startTime: '2026-12-14T15:43:11Z', endTime: '2026-12-14T15:45:29Z' };
        const moved = proposeInterviewMove(short, '2026-12-15', 1438);
        expect(moved.startTime).toBe('2026-12-15T16:45:00.000Z');
        expect(Date.parse(moved.endTime) - Date.parse(moved.startTime)).toBe(138000);
        const overnight = proposeInterviewMove(item, '2026-12-15', 1430);
        expect(overnight.endTime).toBe('2026-12-15T17:45:00.000Z');
        expect(proposeInterviewMove(item, '2026-12-15', -30).startTime).toBe('2026-12-14T17:00:00.000Z');
        expect(sameInterviewTime(proposeInterviewMove(item, '2026-12-14', 9 * 60))).toBe(true);
    });
    it('detects real overlaps for the same application, permits adjacent boundaries and keeps drafts private', () => {
        const moved = proposeInterviewMove(item, '2026-12-14', 10 * 60);
        const other = { ...item, id: 'another', startTime: moved.startTime, endTime: moved.endTime };
        expect(moveConflict(moved, [item, other])).toBe(true);
        expect(moveConflict(moved, [{ ...other, startTime: moved.endTime, endTime: '2026-12-14T05:00:00Z' }])).toBe(false);
        expect(moveConflict(moved, [{ ...other, applicationId: 'different' }])).toBe(false);
        expect(moveConflict(moved, [{ ...other, invitationStatus: 'declined' }])).toBe(false);
        expect(moveConflict({ ...moved, item: { ...item, invitationStatus: 'draft' } }, [other])).toBe(false);
        expect(moveConflict({ ...moved, item: { ...item, invitationStatus: 'declined' } }, [other])).toBe(true);
    });
});
