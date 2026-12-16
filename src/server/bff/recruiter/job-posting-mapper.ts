import type { components } from '@/lib/api/generated/schema';

type Posting = components['schemas']['JobPostingRecord'];
type Company = { id: string; name: string; logoUrl?: string | null };

// Retain the complete Java record for editing; adapt only the existing card/detail model.
export function mapRecruiterPosting(posting: Posting, company: Company): components['schemas']['RecruiterJob'] {
  const status = { DRAFT: 'draft', PENDING_REVIEW: 'pending_review', REJECTED: 'rejected', HIDDEN: 'hidden', ACTIVE: 'open', PAUSED: 'paused', CLOSED: 'closed', EXPIRED: 'closed' } as const;
  return {
    isHot: posting.isHot,
    id: posting.jobPostId, company: { id: company.id, name: company.name, ...(company.logoUrl ? { logoUrl: company.logoUrl } : {}) }, posting, title: posting.title ?? '',
    description: posting.description ?? '', requirements: posting.requirements ?? '', benefits: posting.benefits,
    location: { city: posting.location || 'Chưa cập nhật địa điểm' },
    salary: posting.salaryCurrency ? { currency: posting.salaryCurrency, min: posting.salaryMin, max: posting.salaryMax, negotiable: posting.isSalaryNegotiable ?? false } : undefined,
    level: posting.experienceLevel === 'EXPERT' ? 'senior' : posting.experienceLevel?.toLowerCase() as components['schemas']['JobLevel'] ?? 'junior',
    workType: posting.jobType?.toLowerCase() as components['schemas']['WorkType'] ?? 'full_time',
    status: status[posting.status], headcount: posting.headCount, applicationDeadline: posting.deadline,
    createdAt: posting.createdAt, updatedAt: posting.updatedAt,
  };
}
