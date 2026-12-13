import type { components } from '@/lib/api/generated/schema';
import { createMockApplicationInterviews, createMockApplications } from './applications';
import { mockJobs } from './jobs';

export const CANDIDATE_INTERVIEW_MOCK_NOW = '2026-12-13T03:00:00Z';
const original = createMockApplicationInterviews(createMockApplications(mockJobs));
export const mockCandidateInterviews: components['schemas']['CandidateInterview'][] = [
    { ...original[0], startTime: '2026-12-14T02:00:00Z', endTime: '2026-12-14T03:00:00Z', timezone: 'Asia/Ho_Chi_Minh', version: 0, invitationRevision: 1, meetingUrl: 'https://meet.google.com/talentai-interview' },
    { ...original[1], startTime: '2026-12-15T07:00:00Z', endTime: '2026-12-15T07:45:00Z', timezone: 'Asia/Ho_Chi_Minh', version: 0, invitationRevision: 1 },
    { ...original[0], id: 'b0000000-0000-4000-8000-000000000003', round: 'Vòng 2 · Trao đổi chuyên môn', startTime: '2026-12-18T03:00:00Z', endTime: '2026-12-18T04:00:00Z', invitationStatus: 'pending', timezone: 'Asia/Ho_Chi_Minh', version: 2, invitationRevision: 2, meetingUrl: 'https://teams.microsoft.com/meet/talentai-interview' },
    { ...original[1], id: 'b0000000-0000-4000-8000-000000000004', startTime: '2026-12-10T07:00:00Z', endTime: '2026-12-10T08:00:00Z', status: 'completed', result: 'passed', timezone: 'Asia/Ho_Chi_Minh', version: 3, invitationRevision: 1 },
    { ...original[0], id: 'b0000000-0000-4000-8000-000000000005', startTime: '2026-12-16T02:00:00Z', endTime: '2026-12-16T03:00:00Z', status: 'cancelled', cancelReason: 'Doanh nghiệp điều chỉnh kế hoạch tuyển dụng.', timezone: 'Asia/Ho_Chi_Minh', version: 1, invitationRevision: 1 },
    { ...original[1], id: 'b0000000-0000-4000-8000-000000000006', startTime: '2026-12-17T07:00:00Z', endTime: '2026-12-17T08:00:00Z', invitationStatus: 'declined', declineReason: 'Tôi chưa sắp xếp được thời gian tham gia.', timezone: 'Asia/Ho_Chi_Minh', version: 1, invitationRevision: 1 },
];
