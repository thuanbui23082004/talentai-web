import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleAdminDashboard } from '@/server/bff/admin/dashboard-service';

const base = 'http://gateway.test/api/v1';
const token = 'dashboard-test-token';
const profile = (role: string) => ({ success: true, data: { profile: {
  id: '10000000-0000-4000-8000-000000000001', email: 'admin@example.test', displayName: 'Admin', status: 'ACTIVE', roles: [role],
} } });
function request(path: string) { return new Request(`http://localhost/api/bff/admin/${path}`, { headers: { cookie: `access_token=${token}` } }); }
function network(role = 'ADMIN') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const path = String(url);
    if (path.endsWith('/auth/me')) return Response.json(profile(role));
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer ${token}`);
    if (path.includes('verificationStatus=VERIFIED')) return Response.json({ data: { content: [], totalElements: 20, totalPages: 20 } });
    if (path.includes('verificationStatus=PENDING')) return Response.json({ data: { content: [], totalElements: 3, totalPages: 3 } });
    if (path.includes('/admin/reports?')) return Response.json({ code: 200, data: { totalElements: 2 } });
    if (path.includes('/jobs?')) return Response.json({ code: 200, data: { totalElements: 54 } });
    if (path.endsWith('/admin/orders/statistics')) return Response.json({ totalRevenue: 150000000 });
    if (path.includes('/admin/companies?')) return Response.json({ data: { content: [
      { createdAt: '2026-11-20T09:00:00Z' }, { createdAt: '2026-11-20T10:00:00Z' }, { createdAt: '2026-11-21T10:00:00Z' },
    ], totalElements: 50, totalPages: 1 } });
    if (path.includes('/admin/audit-logs?')) return Response.json({ code: 200, data: { content: [
      { id: '10000000-0000-4000-8000-000000000002', actorRole: 'ROLE_ADMIN', action: 'VERIFY', description: 'Đã xác minh công ty', createdAt: '2026-11-21T10:00:00Z' },
      { id: '10000000-0000-4000-8000-000000000003', actorRole: 'RECRUITER', action: 'CREATE', createdAt: '2026-11-21T09:00:00Z' },
    ], totalElements: 2, totalPages: 1 } });
    throw new Error(`Unexpected request: ${path}`);
  });
}
afterEach(() => vi.restoreAllMocks());

describe('real admin dashboard', () => {
  it('uses backend counts and leaves unsupported counts absent', async () => {
    network();
    const response = await handleAdminDashboard(request('stats/overview'), base);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ availableMetrics: ['new_companies'], companies: { total: 50, pending: 3, verified: 20 },
      jobs: { byStatus: { open: 54 } }, reports: { open: 2 }, revenue: { total: 150000000 } });
  });
  it('derives the company series from real creation dates and applies the date filter', async () => {
    network();
    const response = await handleAdminDashboard(request('stats/timeseries?metric=new_companies&interval=day&from=2026-11-20&to=2026-11-20'), base);
    expect(await response.json()).toMatchObject({ points: [{ date: '2026-11-20', value: 2 }] });
  });
  it('shows only admin audit entries and enforces the admin role', async () => {
    network();
    const logs = await handleAdminDashboard(request('activity-logs?from=2026-11-21T00:00:00%2B07:00&to=2026-11-21T23:59:59%2B07:00'), base);
    expect((await logs.json()).items).toMatchObject([{ action: 'VERIFY', actorRole: 'admin' }]);
    const page = await handleAdminDashboard(request('activity-logs?role=admin&page=1&pageSize=100'), base);
    expect((await page.json()).meta).toMatchObject({ page: 1, pageSize: 100, totalPages: 1, totalItems: 1 });
    vi.restoreAllMocks();
    const fetch = network('RECRUITER');
    expect((await handleAdminDashboard(request('stats/overview'), base)).status).toBe(403);
    expect(fetch.mock.calls.filter(([url]) => String(url).startsWith(base))).toHaveLength(0);
  });
});

it('fills existing user/job cards from admin page totals without summing overlapping roles',async()=>{
  const fetch=network();const old=fetch.getMockImplementation()!;
  fetch.mockImplementation(async(url,init)=>{
    const u=new URL(String(url));
    if (u.pathname === '/api/v1/jobs') return new Response(null,{status:401});
    const count=u.pathname.endsWith('/admin/users')?(u.searchParams.get('role')==='CANDIDATE'?8:u.searchParams.get('role')==='RECRUITER'?5:10):u.pathname.endsWith('/admin/jobs')?(u.searchParams.get('status')==='ACTIVE'?7:u.searchParams.has('status')?3:17):undefined;
    if(count!==undefined)return Response.json({success:true,code:200,data:{items:[],page:0,size:1,totalElements:count,totalPages:count}});
    return old(url,init);
  });
  const response=await handleAdminDashboard(request('stats/overview'),base);
  expect(response.status).toBe(200);expect(await response.json()).toMatchObject({users:{total:10,candidates:8,recruiters:5},jobs:{total:17,byStatus:{pending_review:3,open:7}}});
});
it('older gateway 404 does not remove working company/public-job cards or fabricate zero counts',async()=>{
  const fetch=network();const old=fetch.getMockImplementation()!;
  fetch.mockImplementation(async(url,init)=>/\/admin\/(users|jobs)\?/.test(String(url))?new Response(null,{status:404}):old(url,init));
  const response=await handleAdminDashboard(request('stats/overview'),base);const body=await response.json();
  expect(response.status).toBe(200);expect(body.users).toBeUndefined();expect(body.jobs.total).toBeUndefined();expect(body.companies.total).toBe(50);
});
it('admin count authorization errors cannot be hidden as missing statistics',async()=>{
  const fetch=network();const old=fetch.getMockImplementation()!;
  fetch.mockImplementation(async(url,init)=>String(url).includes('/admin/users?')?new Response(null,{status:403}):old(url,init));
  expect((await handleAdminDashboard(request('stats/overview'),base)).status).toBe(403);
});
