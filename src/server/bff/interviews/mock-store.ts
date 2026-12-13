import type { components } from '@/lib/api/generated/schema';
import { INTERVIEW_MOCK_NOW } from '@/mocks/fixtures/recruiter-interviews';

export function mockInterviewNow() { return INTERVIEW_MOCK_NOW; }

export type MockInterview = components['schemas']['RecruiterInterview'];
export type MockInterviewWorkspace = {
    items: MockInterview[];
    history: components['schemas']['RecruiterInterviewHistory'][];
    keys: Map<string, { fingerprint: string; item: MockInterview }>;
};
const shared = globalThis as typeof globalThis & { interviewWorkspaces?: Map<string, MockInterviewWorkspace> };
export function getInterviewWorkspaces() { return shared.interviewWorkspaces ??= new Map<string, MockInterviewWorkspace>(); }

/** Ownership comes from the authenticated candidate ID, never a query/header. */
export function findCandidateInterviewWorkspace(candidateId: string, interviewId: string) {
    return [...getInterviewWorkspaces().values()].find(store => store.items.some(item => item.id === interviewId && item.candidate?.id === candidateId));
}
export function listOwnedMockInterviews(candidateId: string) {
    return [...getInterviewWorkspaces().values()].flatMap(store => store.items.filter(item => item.candidate?.id === candidateId));
}
