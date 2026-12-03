import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecruiterAiResults } from '@/features/matching/components/recruiter/recruiter-ai-results';
import { ToastProvider } from '@/components/ui/toast';

function renderResults() {
    // ApplicantStatusActions uses the actual toast context, just like the app.
    return renderToStaticMarkup(createElement(ToastProvider, null, createElement(RecruiterAiResults)));
}

const access = vi.hoisted(() => ({ allowed: true }));
vi.mock('@/features/recruiter-services', () => ({
    useAiMatchingAccess: () => ({ allowed: access.allowed, isPending: false, isError: false }),
    AiMatchingUpgradeDialog: () => null,
}));
beforeEach(() => { access.allowed = true; });

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams('jobId=job-1') }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock('@/features/applications/hooks/use-job-pipeline', () => ({ useJobPipelineMove: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock('@/features/jobs', () => ({ useRecruiterJobs: () => ({ data: { items: [{ id: 'job-1', title: 'Frontend Developer', company: { name: 'Công ty thử nghiệm' }, location: { city: 'Hà Nội' } }] } }) }));
vi.mock('@/features/matching/hooks/use-recruiter-results', () => ({
    recruiterMatchKeys: { all: ['recruiter-match-results'] },
    useMatchRankings: () => ({ data: { total: 1, items: [{ applicationId: 'application-1', rank: 1, score: 43.5 }] }, refetch: vi.fn() }),
    useRankedJobApplicants: () => ({ data: [{ id: 'application-1', jobId: 'job-1', status: 'submitted', version: 0, appliedAt: '2026-11-27T08:00:00Z', fullName: 'Nguyễn Test', email: 'test@example.test', phone: '0901234567', applicantSnapshot: { yearsOfExperience: 2 } }], refetch: vi.fn() }),
    useApplicationMatch: () => ({ data: { status: 'SCORED', score: 43.5, details: {
        semantic_score: 40, skill_score: 50, matched_skills: ['React'], missing_skills: ['Zustand'], explanation: 'Nhận xét thật từ backend',
        field_scores: { roles: { score: 10, status: 'partial', reason: 'Vai trò gần phù hợp', evidence: 'Frontend trong CV', requirement: 'Phát triển giao diện', model: 'test' } },
    } } }),
}));

describe('recruiter ranking view', () => {
    it('keeps rankings and applicant scores out of the page without AI access', () => {
        access.allowed = false;
        const html = renderResults();
        expect(html).toContain('Tính năng này cần gói hỗ trợ AI Matching.');
        expect(html).toContain('Danh sách ứng viên');
        expect(html).not.toContain('air-ranking-card');
        expect(html).not.toContain('Nguyễn Test');
        expect(html).not.toContain('Không tải được bảng xếp hạng');
    });
    it('fills the restored ranking and score layout with API data and shared criteria', () => {
        const html = renderResults();
        for (const value of ['air-job-card', 'air-ranking-card', 'air-detail-card', 'air-gauge-container', 'Nguyễn Test', 'test@example.test', '43,5%', 'React', 'Zustand', 'Nhận xét thật từ backend', 'Vai trò gần phù hợp', 'Frontend trong CV', 'Phát triển giao diện']) expect(html).toContain(value);
        expect(html).toContain('Chưa có nhận xét cho tiêu chí này.');
        expect(html).not.toContain('nguyenvanan@gmail.com');
        expect(html).toContain('/recruiter/candidates/application-1?from=job');
        expect(html).toContain('Xem xét hồ sơ');
        expect(html).toContain('Từ chối hồ sơ');
        expect(html).not.toContain('role="combobox"');
    });
});
