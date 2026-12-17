import type { CandidateInterviewQuery } from './types';
export const candidateInterviewKeys = {
    all: ['candidate-interviews'] as const,
    lists: (userId?: string) => ['candidate-interviews', userId, 'list'] as const,
    list: (userId: string | undefined, query: CandidateInterviewQuery) => ['candidate-interviews', userId, 'list', query] as const,
    detail: (userId: string | undefined, id: string) => ['candidate-interviews', userId, 'detail', id] as const,
    confirmed: (userId?: string) => ['candidate-interviews', userId, 'confirmed'] as const,
};
