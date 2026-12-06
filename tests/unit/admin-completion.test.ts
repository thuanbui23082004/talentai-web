import { afterEach, expect, test, vi } from 'vitest';
import { normalizeAdminAuditAction } from '@/server/bff/admin/dashboard-service';
import { userRolesInputSchema } from '@/features/admin/schemas/users';
import { canModerateJob } from '@/features/admin/job-rules';
import { getReportedJob } from '@/features/reports/services/admin-reports';
import { apiClient } from '@/lib/api';

afterEach(()=>vi.restoreAllMocks());
test('canonical audit actions give company and catalog operations their labels',()=>{
  expect(normalizeAdminAuditAction('COMPANY','SUSPEND')).toBe('company.suspend');
  expect(normalizeAdminAuditAction('COMPANY','RESTORE')).toBe('company.restore');
  expect(normalizeAdminAuditAction('INDUSTRY','CREATE')).toBe('catalog.create');
  expect(normalizeAdminAuditAction('COMPANY','company.verify')).toBe('company.verify');
  expect(normalizeAdminAuditAction('UNKNOWN','FUTURE_ACTION')).toBe('FUTURE_ACTION');
});
test('only hidden jobs expose unhide and roles require a real changed set input',()=>{
  expect(canModerateJob('hidden','unhide')).toBe(true);
  expect(canModerateJob('paused','unhide')).toBe(false);
  expect(userRolesInputSchema.safeParse({roles:['candidate','recruiter'],reason:'Valid reason'}).success).toBe(true);
  expect(userRolesInputSchema.safeParse({roles:['candidate','candidate'],reason:'Valid reason'}).success).toBe(false);
});
test('report preview reads the Admin detail endpoint rather than the public job endpoint',async()=>{
  const jobId='10000000-0000-4000-8000-000000000003';
  const data={id:jobId,title:'Hidden evidence',company:{id:'10000000-0000-4000-8000-000000000004',name:'Test'},location:{city:'Hà Nội'},status:'hidden',description:'Evidence',requirements:'Test'};
  const call=vi.spyOn(apiClient,'GET').mockResolvedValue({data,response:new Response()} as never);
  expect((await getReportedJob(jobId)).status).toBe('hidden');
  expect(call).toHaveBeenCalledWith('/admin/jobs/{jobId}',{params:{path:{jobId}},signal:undefined});
});
