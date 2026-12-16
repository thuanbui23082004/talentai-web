import type { JobApplicant } from './types';

export const JOB_PIPELINE_STAGES: JobApplicant['status'][] = [
    'submitted', 'reviewing', 'shortlisted', 'interview_scheduled',
    'offered', 'hired', 'rejected', 'withdrawn',
];

// The search projection can lag behind a successful status update. A lower
// version must not replace the application the backend has already saved.
export function reconcileJobPipeline(previous: JobApplicant[] | undefined, incoming: JobApplicant[]) {
    const known = new Map(previous?.map(item => [item.id, item]));
    return incoming.map(item => {
        const current = known.get(item.id);
        return reconcileJobApplicant(current, item);
    });
}

export function reconcileJobApplicant(previous: JobApplicant | undefined, incoming: JobApplicant) {
    return previous && previous.version > incoming.version ? previous : incoming;
}

export function jobPipelineCounts(items: JobApplicant[]) {
    const counts = Object.fromEntries(JOB_PIPELINE_STAGES.map(stage => [stage, 0])) as Record<JobApplicant['status'], number>;
    for (const item of items) counts[item.status]++;
    return counts;
}

function normalizeSearch(value: string) {
    return value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

export function filterJobPipeline<T extends Pick<JobApplicant, "fullName" | "email">>(items: T[], search: string) {
    const query = normalizeSearch(search.trim());
    if (!query) return items;
    return items.filter(item => normalizeSearch(`${item.fullName ?? ''} ${item.email ?? ''}`).includes(query));
}
