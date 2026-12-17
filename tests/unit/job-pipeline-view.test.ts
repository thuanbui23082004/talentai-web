import { describe, expect, it } from 'vitest';
import { filterJobPipeline, jobPipelineCounts, reconcileJobApplicant, reconcileJobPipeline } from '@/features/applications/job-pipeline-view';
import type { JobApplicant } from '@/features/applications/types';

const base: JobApplicant = { id: '1', applicantId: '1', jobId: '1', resumeId: '1', appliedAt: '2026-11-29T08:00:00Z', version: 0, status: 'submitted' };
const items: JobApplicant[] = [
    { ...base, fullName: 'Đỗ Minh', email: 'minh@example.com' },
    { ...base, id: '2', fullName: 'Anh Hiếu', email: 'hieu@example.com', status: 'reviewing' },
    { ...base, id: '3', fullName: undefined, email: undefined, status: 'rejected' },
];

describe('job pipeline overview and search', () => {
    it('counts every stage, including terminal outcomes and empty stages', () => {
        expect(jobPipelineCounts(items)).toEqual({ submitted: 1, reviewing: 1, shortlisted: 0, interview_scheduled: 0, offered: 0, hired: 0, rejected: 1, withdrawn: 0 });
    });
    it('finds Vietnamese names without accents and email addresses regardless of case', () => {
        expect(filterJobPipeline(items, '  DO minh ')).toEqual([items[0]]);
        expect(filterJobPipeline(items, 'HIEU@EXAMPLE.COM')).toEqual([items[1]]);
        expect(filterJobPipeline(items, 'không tồn tại')).toEqual([]);
    });
    it('keeps applicants with missing identity fields when search is cleared', () => {
        expect(filterJobPipeline(items, '   ')).toEqual(items);
        expect(jobPipelineCounts(items).submitted).toBe(1);
    });
});

describe('job pipeline search projection consistency', () => {
    it('retains a confirmed detail version while a refetch returns an older projection', () => {
        const latest: JobApplicant = { ...items[0], status: 'shortlisted', version: 2 };
        expect(reconcileJobApplicant(latest, { ...latest, status: 'reviewing', version: 1 })).toBe(latest);
        expect(reconcileJobApplicant(latest, { ...latest, status: 'interview_scheduled', version: 3 }).version).toBe(3);
    });
    it('preserves a confirmed status and version when the list still returns an older version', () => {
        const saved: JobApplicant = { ...items[0], status: 'reviewing', version: 1 };
        const result = reconcileJobPipeline([saved, items[1]], items.slice(0, 2));
        expect(result).toEqual([saved, items[1]]);
        expect(jobPipelineCounts(result)).toMatchObject({ submitted: 0, reviewing: 2 });
    });

    it('accepts equal and newer server versions, including changes made by another recruiter', () => {
        const saved: JobApplicant = { ...items[0], status: 'reviewing', version: 1 };
        const latest: JobApplicant = { ...saved, status: 'shortlisted', version: 2 };
        expect(reconcileJobPipeline([saved], [latest])).toEqual([latest]);
        expect(reconcileJobPipeline([saved], [{ ...saved, fullName: 'Tên đã cập nhật' }])[0].fullName).toBe('Tên đã cập nhật');
    });

    it('uses the server list on initial load and does not restore records absent from that list', () => {
        expect(reconcileJobPipeline(undefined, items)).toEqual(items);
        expect(reconcileJobPipeline(items, [items[1]])).toEqual([items[1]]);
        expect(reconcileJobPipeline(items, [])).toEqual([]);
    });
});
