import type { RecruiterInterview } from './types';
import type { InterviewIdentity } from './services/interview-identities';

export type InterviewAudience = 'recruiter' | 'candidate';

/** The same calendar components present the other party, never the signed-in user. */
export function interviewCardContent(item: RecruiterInterview, audience: InterviewAudience = 'recruiter', identity?: InterviewIdentity) {
    const company = item.company?.name?.trim() || identity?.name || 'Doanh nghiệp tuyển dụng';
    const job = item.jobTitle?.trim() || (audience === 'candidate' ? identity?.jobTitle : undefined) || 'Vị trí tuyển dụng';
    const title = audience === 'candidate' ? job : item.candidate?.fullName || identity?.name || 'Ứng viên';
    return { title, subtitle: audience === 'candidate' ? company : job, avatarName: audience === 'candidate' ? company : title, avatarUrl: identity?.avatarUrl };
}
