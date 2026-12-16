import { randomUUID } from 'node:crypto';
import type { components } from '@/lib/api/generated/schema';
import { apiError } from '../responses';
import { getRecruiterMockStore, getDeletedJobIds, getMockCompanies } from './mock-store';
import { getMockAccounts } from './account-store';
import { readMockSubscription } from './subscription-checkout-mock';

type Operation = components['schemas']['HotPostOperation'];
const shared = globalThis as typeof globalThis & { talentaiHotJobs?: { latest: Map<string, Operation>; keys: Map<string, Operation>; used: Map<string, number> } };
const store = shared.talentaiHotJobs ??= { latest: new Map(), keys: new Map(), used: new Map() };

export function mockHotJob(request: Request, userId: string, jobId: string, key: string | null) {
  const workspace = getRecruiterMockStore();
  const companyId = workspace.workspaces.get(userId)?.companyId ?? getMockAccounts().get(userId)?.user.companyId;
  const job = workspace.jobs.find(job => job.id === jobId && job.company.id === companyId && !getDeletedJobIds().has(jobId));
  if (!job) return apiError(404, 'NOT_FOUND', 'Không tìm thấy tin tuyển dụng.');
  if (request.headers.get('x-mock-scenario') === 'error') return apiError(503, 'SERVICE_UNAVAILABLE', 'Chưa thể xử lý yêu cầu.');
  const reply = (operation: Operation, status = 200) => Response.json(operation, { status, headers: { 'Cache-Control': 'private, no-store' } });
  if (request.method === 'GET') {
    const operation = store.latest.get(jobId);
    if (operation?.status === 'PENDING' && request.headers.get('x-mock-scenario') !== 'slow') {
      const subscription = readMockSubscription(userId);
      const period = `${companyId}:${subscription.subscriptionId}`;
      const remaining = subscription.quotas?.HOT_POSTS?.remaining ?? 0;
      if (job.status !== 'open' || (job.applicationDeadline && Date.parse(job.applicationDeadline) <= Date.now())) {
        operation.status = 'REJECTED'; operation.errorCode = 'JOB_NOT_ACTIVE';
      } else if (subscription.status === 'ACTIVE' && subscription.expiresAt && Date.parse(subscription.expiresAt) > Date.now() && (remaining === 'UNLIMITED' || (typeof remaining === 'number' && remaining > (store.used.get(period) ?? 0)))) {
        operation.status = 'GRANTED'; operation.grantId = randomUUID(); operation.hotUntil = subscription.expiresAt;
        store.used.set(period, (store.used.get(period) ?? 0) + 1);
        job.isHot = true;
        if (job.posting) job.posting.isHot = true;
      } else { operation.status = 'REJECTED'; operation.errorCode = 'HOT_POST_QUOTA_EXCEEDED'; }
    }
    return reply(operation ?? { jobId, status: 'NONE' });
  }
  const cacheKey = `${companyId}:${key}`;
  const previous = store.keys.get(cacheKey);
  if (previous) return previous.jobId === jobId ? reply(previous, 202) : apiError(409, 'CONFLICT', 'Mã yêu cầu đã dùng cho tin khác.');
  if (!companyId || getMockCompanies().get(companyId)?.verificationStatus !== 'verified') return apiError(403, 'FORBIDDEN', 'Doanh nghiệp cần được xác thực trước khi gắn tin hot.');
  if (job.status !== 'open' || (job.applicationDeadline && Date.parse(job.applicationDeadline) <= Date.now())) return apiError(412, 'JOB_CLOSED', 'Chỉ gắn hot cho tin đang hoạt động và còn hạn.');
  const active = store.latest.get(jobId);
  const operation: Operation = active?.status === 'PENDING' || (active?.status === 'GRANTED' && active.hotUntil && Date.parse(active.hotUntil) > Date.now()) ? active : { jobId, requestId: randomUUID(), status: 'PENDING' };
  if (operation.status === 'GRANTED') {
    job.isHot = true;
    if (job.posting) job.posting.isHot = true;
  }
  store.keys.set(cacheKey, operation); store.latest.set(jobId, operation);
  return reply(operation, 202);
}
