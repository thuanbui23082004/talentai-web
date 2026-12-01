import { describe, expect, it } from 'vitest';
import { filterJobPipeline, jobPipelineCounts } from '@/features/applications/job-pipeline-view';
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
