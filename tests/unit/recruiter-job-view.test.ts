import { describe, expect, it } from 'vitest';
import { toRecruiterJobView } from '@/features/jobs/utils/job-view';
import { mockEditableJob } from '@/mocks/fixtures/editable-job';

describe('recruiter job detail data availability', () => {
  it('distinguishes missing statistics and posting facts from recorded zero values', () => {
    const view = toRecruiterJobView({ ...mockEditableJob, stats: undefined, updatedAt: undefined, minExperienceYears: undefined, headcount: undefined, posting: undefined });
    expect(view).toMatchObject({ hasApplicantCount: false, hasViewCount: false, hasUpdatedAt: false, hasExperience: false, hasHeadcount: false });
  });

  it('keeps genuine zero counts and no experience requirement available to display', () => {
    const view = toRecruiterJobView({ ...mockEditableJob, stats: { applicationCount: 0, viewCount: 0 }, minExperienceYears: 0 });
    expect(view).toMatchObject({ applicants: 0, viewCount: 0, hasApplicantCount: true, hasViewCount: true, hasExperience: true });
  });

  it('provides the full address for the detail header while retaining the card location', () => {
    const view = toRecruiterJobView({ ...mockEditableJob, location: { city: 'Hà Nội', address: '12 Hùng Vương' } });
    expect(view.locationDetail).toBe('12 Hùng Vương, Hà Nội');
    expect(view.location).toBe('Hà Nội');
  });
});
