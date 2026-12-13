import type { components } from '@/lib/api/generated/schema';
import { mockCandidateDetails } from './candidate-details';
import { recruiterCompany } from './recruiter-company';

export const INTERVIEW_MOCK_NOW = '2026-12-12T03:00:00Z';
const eligibleApplications = mockCandidateDetails.filter(application => application.status === 'interview');
export const mockRecruiterInterviews: components['schemas']['RecruiterInterview'][] = [
    ['2026-12-12T03:30:00Z', '2026-12-12T04:30:00Z', 'pending', 'scheduled', 'Trao đổi chuyên môn & định hướng'],
    ['2026-12-12T07:00:00Z', '2026-12-12T08:00:00Z', 'accepted', 'scheduled', 'Phỏng vấn kỹ thuật · Vòng 2'],
    ['2026-12-14T02:00:00Z', '2026-12-14T03:00:00Z', 'accepted', 'scheduled', 'Đánh giá năng lực & giải quyết vấn đề'],
    ['2026-12-14T02:30:00Z', '2026-12-14T03:30:00Z', 'pending', 'scheduled', 'Trao đổi văn hóa & mục tiêu nghề nghiệp'],
    ['2026-12-15T07:00:00Z', '2026-12-15T08:00:00Z', 'draft', 'scheduled', 'Phỏng vấn chuyên môn · Vòng 1'],
    ['2026-12-10T02:00:00Z', '2026-12-10T03:00:00Z', 'accepted', 'completed', 'Đánh giá kỹ thuật chuyên sâu'],
    ['2026-12-16T03:00:00Z', '2026-12-16T04:00:00Z', 'declined', 'scheduled', 'Trao đổi với quản lý tuyển dụng'],
    ['2026-12-11T07:00:00Z', '2026-12-11T08:00:00Z', 'pending', 'cancelled', 'Trao đổi sơ bộ'],
].map(([startTime, endTime, invitationStatus, status, round], index) => {
    const app = eligibleApplications[index % eligibleApplications.length];
    return {
        id: `91000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`, applicationId: app.id,
        jobId: app.jobId, jobTitle: app.jobTitle, candidate: { id: app.candidate.id, fullName: app.candidate.fullName },
        company: { id: recruiterCompany.id, name: recruiterCompany.name }, round, startTime, endTime,
        timezone: 'Asia/Ho_Chi_Minh', mode: index === 3 ? 'offline' : 'online',
        ...(index === 3 ? { location: 'Phòng họp A · Văn phòng Sao Mai, Hà Nội' } : { meetingUrl: 'https://meet.google.com/example-room' }),
        invitationStatus: invitationStatus as components['schemas']['RecruiterInterview']['invitationStatus'],
        status: status as components['schemas']['RecruiterInterview']['status'], version: 0, invitationRevision: invitationStatus === 'draft' ? 0 : 1,
        interviewers: index % 2 ? ['Minh Anh', 'Hoàng Nam'] : ['Thu Hà'], message: 'Vui lòng chuẩn bị CV và tham gia trước giờ hẹn 5 phút.',
        ...(status === 'completed' ? { result: 'passed' as const, resultNote: 'Đáp ứng yêu cầu chuyên môn. Trao đổi rõ ràng, có tư duy hệ thống.' } : {}),
        ...(status === 'cancelled' ? { cancelReason: 'Điều chỉnh kế hoạch tuyển dụng.' } : {}),
        ...(invitationStatus === 'declined' ? { declineReason: 'Ứng viên bận vào thời gian này, mong được hẹn lại.' } : {}),
        createdAt: '2026-12-08T03:00:00Z', updatedAt: '2026-12-08T03:00:00Z',
    };
});
