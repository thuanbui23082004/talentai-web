import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { mockEditableJob } from '@/mocks/fixtures/editable-job';
import { getJobDetail } from '@/features/jobs/services/jobs';
import { getPublicJobSharePath, JobShareUnavailableError } from '@/features/jobs/services/job-sharing';

vi.mock('@/features/jobs/services/jobs', () => ({ getJobDetail: vi.fn() }));
const job = { id: mockEditableJob.id, status: 'open', postingStatus: 'ACTIVE' } as const;
afterEach(() => { vi.resetAllMocks(); vi.useRealTimers(); });

describe('public recruiter job sharing', () => {
    it('returns the public path only after checking current public visibility', async () => {
        vi.mocked(getJobDetail).mockResolvedValue({ ...mockEditableJob, status: 'open', applicationDeadline: undefined });
        await expect(getPublicJobSharePath(job)).resolves.toBe(`/jobs/${job.id}`);
        expect(getJobDetail).toHaveBeenCalledExactlyOnceWith(job.id);
    });
    it.each(['draft', 'pending_review', 'paused', 'closed', 'locked'] as const)('does not share a %s job', async status => {
        await expect(getPublicJobSharePath({ ...job, status })).rejects.toBeInstanceOf(JobShareUnavailableError);
        expect(getJobDetail).not.toHaveBeenCalled();
    });
    it('rejects an expired posting even if the legacy status is open', async () => {
        await expect(getPublicJobSharePath({ ...job, postingStatus: 'EXPIRED' })).rejects.toBeInstanceOf(JobShareUnavailableError);
        expect(getJobDetail).not.toHaveBeenCalled();
    });
    it('rejects a job closed after the recruiter page was loaded', async () => {
        vi.mocked(getJobDetail).mockResolvedValue({ ...mockEditableJob, status: 'closed' });
        await expect(getPublicJobSharePath(job)).rejects.toBeInstanceOf(JobShareUnavailableError);
    });
    it('rejects a job past its Vietnam application deadline', async () => {
        vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T17:01:00Z'));
        vi.mocked(getJobDetail).mockResolvedValue({ ...mockEditableJob, status: 'open', applicationDeadline: '2026-12-01' });
        await expect(getPublicJobSharePath(job)).rejects.toBeInstanceOf(JobShareUnavailableError);
    });
    it('allows sharing until the end of the deadline day', async () => {
        vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T16:59:00Z'));
        vi.mocked(getJobDetail).mockResolvedValue({ ...mockEditableJob, status: 'open', applicationDeadline: '2026-12-01' });
        await expect(getPublicJobSharePath(job)).resolves.toBe(`/jobs/${job.id}`);
    });
    it('rejects a recruiting job hidden from the public endpoint', async () => {
        vi.mocked(getJobDetail).mockRejectedValue(new ApiError('hidden', 404));
        await expect(getPublicJobSharePath(job)).rejects.toBeInstanceOf(JobShareUnavailableError);
    });
    it('keeps service failures distinct from unavailable jobs', async () => {
        const failure = new ApiError('unavailable', 503);
        vi.mocked(getJobDetail).mockRejectedValue(failure);
        await expect(getPublicJobSharePath(job)).rejects.toBe(failure);
    });
});
