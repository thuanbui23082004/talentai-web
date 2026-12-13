import type { InterviewQuery } from './types';
export const scheduleKeys = {
    all: ['recruiter-interviews'] as const,
    confirmed: (userId?: string) => ['recruiter-interviews', 'confirmed', userId] as const,
    collections: (userId?: string) => ['recruiter-interviews', 'schedule', userId] as const,
    calendar: (userId: string | undefined, query: InterviewQuery) => [...scheduleKeys.collections(userId), query] as const,
    detail: (userId: string | undefined, id: string) => ['recruiter-interviews', 'record', userId, id] as const,
    history: (userId: string | undefined, id: string) => ['recruiter-interviews', 'history', userId, id] as const,
    application: (userId: string | undefined, id: string) => ['recruiter-interviews', 'application', userId, id] as const,
    jobs: (userId?: string) => ['recruiter-interviews', 'jobs', userId] as const,
    applicant: (userId?: string, applicationId?: string) => ['recruiter-interviews', 'cv-applicant', userId, applicationId] as const,
    applicants: (userId: string | undefined, jobId: string) => ['recruiter-interviews', 'eligible', userId, jobId] as const,
};
