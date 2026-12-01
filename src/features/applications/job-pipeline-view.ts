import type { JobApplicant } from './types';

export const JOB_PIPELINE_STAGES: JobApplicant['status'][] = [
    'submitted', 'reviewing', 'shortlisted', 'interview_scheduled',
    'offered', 'hired', 'rejected', 'withdrawn',
];

export function jobPipelineCounts(items: JobApplicant[]) {
    const counts = Object.fromEntries(JOB_PIPELINE_STAGES.map(stage => [stage, 0])) as Record<JobApplicant['status'], number>;
    for (const item of items) counts[item.status]++;
    return counts;
}

function normalizeSearch(value: string) {
    return value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

export function filterJobPipeline(items: JobApplicant[], search: string) {
    const query = normalizeSearch(search.trim());
    if (!query) return items;
    return items.filter(item => normalizeSearch(`${item.fullName ?? ''} ${item.email ?? ''}`).includes(query));
}
