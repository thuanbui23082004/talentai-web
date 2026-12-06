import { ApiError } from '@/lib/api/errors';
import { formatDeadline } from '@/lib/utils';
import type { RecruiterJobView } from '../utils/job-view';
import { getJobDetail } from './jobs';

export class JobShareUnavailableError extends Error {}

export async function getPublicJobSharePath(job: Pick<RecruiterJobView, 'id' | 'status' | 'postingStatus'>) {
    if (job.status !== 'open' || (job.postingStatus && job.postingStatus !== 'ACTIVE')) {
        throw new JobShareUnavailableError();
    }
    // Read the public endpoint at click time: cached recruiter data can be stale,
    // and a recruiting job may no longer be publicly visible after moderation.
    try {
        const current = await getJobDetail(job.id);
        if (current.status !== 'open' || formatDeadline(current.applicationDeadline) === 'Đã hết hạn') {
            throw new JobShareUnavailableError();
        }
    } catch (error) {
        if (error instanceof ApiError && [403, 404, 410].includes(error.status)) {
            throw new JobShareUnavailableError();
        }
        throw error;
    }
    return `/jobs/${encodeURIComponent(job.id)}`;
}
