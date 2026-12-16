import type { components } from '@/lib/api/generated/schema';
import { mockJobs } from '@/mocks/fixtures/jobs';
import { jobPostingCatalogs } from '@/mocks/fixtures/job-posting-catalogs';
import { getDeletedJobIds, getMockCompanies, getRecruiterMockStore } from '../recruiter/mock-store';

// Build a public projection on read so moderation and recruiter changes take effect together.
export function publishedMockJobs() {
    const deleted = getDeletedJobIds();
    const companies = getMockCompanies();
    return getRecruiterMockStore().jobs.flatMap(job => {
        const { posting } = job;
        if (job.status !== 'open' || posting?.status !== 'ACTIVE' || deleted.has(job.id)) return [];
        if (posting.deadline && Date.parse(posting.deadline) <= Date.now()) return [];
        const company = companies.get(job.company.id);
        if (company?.verificationStatus !== 'verified') return [];
        const [provinceCode, wardCode] = posting.workplace?.split(':') ?? [];
        const summary: components['schemas']['JobSummary'] = {
            id: job.id, title: job.title, status: 'open',
            company: { id: company.id, name: company.name, logoUrl: company.logoUrl, isVerified: true },
            location: { city: job.location.city, provinceCode, wardCode },
            salary: job.salary, level: job.level, workType: job.workType,
            experienceLevel: posting.experienceLevel, jobType: posting.jobType, workMode: posting.workMode,
            skills: jobPostingCatalogs.skills.flatMap(({ skillId, skillName }) =>
                skillId && skillName && posting.skillIds?.includes(skillId) ? [skillName] : []),
            postedAt: posting.publishedAt, applicationDeadline: posting.deadline?.slice(0, 10),
        };
        const detail: components['schemas']['JobDetail'] = {
            ...summary, description: job.description, requirements: job.requirements,
            benefits: job.benefits, headcount: job.headcount,
        };
        return [{ summary, detail, categoryId: posting.categoryId }];
    });
}

export function findMockJob(id: string) {
    return mockJobs.find(job => job.id === id) ?? publishedMockJobs().find(job => job.summary.id === id)?.summary;
}
