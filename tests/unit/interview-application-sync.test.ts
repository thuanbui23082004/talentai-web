import { afterEach, expect, it, vi } from 'vitest';
import { readInvitedApplicant } from '@/features/interviews/services/schedule-options';
import example from '../../contracts/examples/job-applicants.json';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ apiClient: { GET: get } }));
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

it('waits for a real application version after the invitation instead of fabricating a stage or version', async () => {
    vi.useFakeTimers();
    const before = { ...example.items[0], status: 'shortlisted', version: 2 };
    const saved = { ...before, status: 'interview_scheduled', version: 3 };
    get.mockResolvedValueOnce({ data: before }).mockResolvedValueOnce({ data: saved });
    const pending = readInvitedApplicant(before.id); await vi.runAllTimersAsync();
    expect(await pending).toEqual(saved); expect(get).toHaveBeenCalledTimes(2);
});
it('bounds projection convergence reads when the index has not caught up', async () => {
    vi.useFakeTimers(); const before = { ...example.items[0], status: 'shortlisted', version: 2 };
    get.mockResolvedValue({ data: before });
    const pending = readInvitedApplicant(before.id); await vi.runAllTimersAsync();
    expect(await pending).toEqual(before); expect(get).toHaveBeenCalledTimes(3);
});
it('keeps a newer terminal outcome made concurrently by another actor', async () => {
    const latest = { ...example.items[0], status: 'withdrawn', version: 4 };
    get.mockResolvedValue({ data: latest });
    expect(await readInvitedApplicant(latest.id)).toEqual(latest); expect(get).toHaveBeenCalledTimes(1);
});
it('does not retry a failed GET or trigger another mutation', async () => {
    get.mockRejectedValue(new Error('Unavailable'));
    await expect(readInvitedApplicant(example.items[0].id)).rejects.toThrow('Unavailable');
    expect(get).toHaveBeenCalledTimes(1);
});
