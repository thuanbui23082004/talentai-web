import { expect, it, vi } from 'vitest';
import { readAllInterviewPages } from '@/features/interviews/services/read-all-pages';
import { QueryClient } from '@tanstack/react-query';
import { interviewQueryMetadata, isInterviewQueryForUser } from '@/lib/api/interview-query-metadata';
import { scheduleKeys } from '@/features/interviews/schedule-query-keys';
import { candidateInterviewKeys } from '@/features/interviews/candidate-query-keys';

it('fetches later pages concurrently with a limit of three and preserves page order', async () => {
    const started: number[] = []; const release = new Map<number, () => void>(); let active = 0, maximum = 0;
    const result = readAllInterviewPages(async page => {
        started.push(page); active++; maximum = Math.max(maximum, active);
        if (page > 1 && page < 5) await new Promise<void>(resolve => release.set(page, resolve));
        active--; return { items: [page], meta: { totalPages: 7 } };
    });
    await vi.waitFor(() => expect(started).toEqual([1, 2, 3, 4]));
    release.get(4)!(); release.get(2)!(); release.get(3)!();
    expect(await result).toEqual([1, 2, 3, 4, 5, 6, 7]); expect(maximum).toBe(3);
});
it('fails the entire result when any page fails and respects cancellation between batches', async () => {
    await expect(readAllInterviewPages(async page => { if (page === 3) throw new Error('read failed'); return { items: [page], meta: { totalPages: 4 } }; })).rejects.toThrow('read failed');
    const abort = new AbortController(); const read = vi.fn(async () => { abort.abort(); return { items: [1], meta: { totalPages: 5 } }; });
    await expect(readAllInterviewPages(read, abort.signal)).rejects.toThrow(); expect(read).toHaveBeenCalledTimes(1);
});

it('reconciles interview notifications without invalidating another account or the job selector', async () => {
    const client = new QueryClient(); const own = candidateInterviewKeys.list('candidate-one', {}), other = candidateInterviewKeys.list('candidate-two', {}), jobs = scheduleKeys.jobs('candidate-one');
    await Promise.all([
        client.fetchQuery({ queryKey: own, meta: interviewQueryMetadata('candidate-one'), queryFn: async () => [] }),
        client.fetchQuery({ queryKey: other, meta: interviewQueryMetadata('candidate-two'), queryFn: async () => [] }),
        client.fetchQuery({ queryKey: jobs, queryFn: async () => [] }),
    ]);
    await client.invalidateQueries({ predicate: query => isInterviewQueryForUser(query.meta, 'candidate-one'), refetchType: 'none' });
    expect(client.getQueryState(own)?.isInvalidated).toBe(true);
    expect(client.getQueryState(other)?.isInvalidated).toBe(false); expect(client.getQueryState(jobs)?.isInvalidated).toBe(false);
    client.clear();
});
