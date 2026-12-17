import type { components } from '@/lib/api/generated/schema';
import { INTERVIEW_MOCK_NOW, mockRecruiterInterviews } from '@/mocks/fixtures/recruiter-interviews';

export function mockInterviewNow() { return INTERVIEW_MOCK_NOW; }

export type MockInterview = components['schemas']['RecruiterInterview'];
export type MockInterviewWorkspace = {
    items: MockInterview[];
    history: components['schemas']['RecruiterInterviewHistory'][];
    keys: Map<string, { fingerprint: string; item: MockInterview }>;
};
const shared = globalThis as typeof globalThis & { interviewWorkspaces?: Map<string, MockInterviewWorkspace> };
export function getInterviewWorkspaces() { return shared.interviewWorkspaces ??= new Map<string, MockInterviewWorkspace>(); }

export function mockInterviewWorkspace(companyId: string, actorId: string) {
    const stores = getInterviewWorkspaces();
    let store = stores.get(companyId);
    if (!store) {
        const items = structuredClone(mockRecruiterInterviews.filter(item => item.company?.id === companyId));
        store = { items, keys: new Map(), history: items.map((item, i) => ({ id: `92000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, interviewId: item.id, actorId, action: 'created', after: structuredClone(item), createdAt: item.createdAt })) };
        stores.set(companyId, store);
    }
    return store;
}

/** Ownership comes from the authenticated candidate ID, never a query/header. */
export function findCandidateInterviewWorkspace(candidateId: string, interviewId: string) {
    return [...getInterviewWorkspaces().values()].find(store => store.items.some(item => item.id === interviewId && item.candidate?.id === candidateId));
}
export function listOwnedMockInterviews(candidateId: string) {
    return [...getInterviewWorkspaces().values()].flatMap(store => store.items.filter(item => item.candidate?.id === candidateId));
}
