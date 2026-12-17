import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { handleAdminUsersService } from '@/server/bff/admin/users-service';
import { handleAdminJobsService } from '@/server/bff/admin/jobs-service';
import { handleAdminCompanyVerification } from '@/server/bff/admin/company-verification-service';
import { csrfTokenFor } from '@/server/bff/auth/cookies';

const base = 'http://gateway.test/api/v1';
const adminId = '10000000-0000-4000-8000-000000000001';
const userId = '10000000-0000-4000-8000-000000000002';
const jobId = '10000000-0000-4000-8000-000000000003';
const companyId = '10000000-0000-4000-8000-000000000004';
const logId = '10000000-0000-4000-8000-000000000005';
const when = '2026-12-01T00:00:00Z';
const user = { id: userId, email: 'candidate@example.test', displayName: 'Test candidate', roles: ['CANDIDATE'], status: 'ACTIVE', createdAt: when, lockedAt: null, lockedReason: null, passwordHash: 'must-not-leak' };
const job = { jobPostId: jobId, companyId, title: 'Test pending job', status: 'PENDING_REVIEW', isDeleted: false, createdAt: when, updatedAt: when, skillIds: [], description: null, requirements: null, location: null, experienceLevel: null, jobType: null };
const company = { id: companyId, name: 'Test company', verificationStatus: 'VERIFIED', status: 'ACTIVE', createdAt: when };
const page = (items: unknown[], number=0, size=20, total=items.length, pages=items.length?1:0) => ({ items, page: number, size, totalElements: total, totalPages: pages });
const auth = (data: unknown) => Response.json({ success: true, data });
const service = (data: unknown) => Response.json({ code: 200, message: 'Success', data });
function request(path: string, method='GET', body?: unknown, extra: Record<string,string>={}) {
  return new Request('http://localhost:3100/api/bff/admin/'+path, { method, headers: { cookie:'access_token=unit-access', ...(method==='GET'?{}:{origin:'http://localhost:3100','x-csrf-token':csrfTokenFor({access:'unit-access'})}), ...extra }, ...(body===undefined?{}:{body:JSON.stringify(body)}) });
}
let role = 'ADMIN';
let override: ((url: URL, init?: RequestInit) => Response|Promise<Response>|undefined) | undefined;
let calls: { url: URL; method: string; body?: unknown }[];
beforeEach(()=>{
  vi.stubEnv('DATA_MODE','mock');vi.stubEnv('ADMIN_DATA_MODE','real');vi.stubEnv('COMPANY_DATA_MODE','real');vi.stubEnv('BACKEND_API_URL',base);
  role='ADMIN';calls=[];override=undefined;
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
    const url=new URL(String(input));
    calls.push({url,method:init?.method??'GET',body:init?.body?JSON.parse(String(init.body)):undefined});
    if (url.pathname.endsWith('/auth/me')) return auth({profile:{id:adminId,email:'admin@example.test',displayName:'Test admin',roles:[role],status:'ACTIVE'}});
    const custom=override?.(url,init);if(custom!==undefined)return custom;
    if(url.pathname.endsWith('/admin/users'))return auth(page([user],Number(url.searchParams.get('page')??0),Number(url.searchParams.get('size')??20)));
    if(url.pathname.endsWith(`/admin/users/${userId}`))return auth(user);
    if(url.pathname.endsWith('/history')&&url.pathname.includes('/users/'))return auth(page([{id:logId,action:'LOCK',actorId:adminId,actorDisplayName:'Test admin',reason:'Test reason',createdAt:when,oldValue:{token:'must-not-leak'}}]));
    if(url.pathname.endsWith('/lock'))return auth({user:{...user,status:'DISABLED',lockedAt:when,lockedReason:'Test reason'},ownedCompanyIds:[companyId]});
    if(url.pathname.endsWith('/unlock'))return auth(user);
    if(url.pathname.endsWith('/admin/jobs'))return service(page([job],Number(url.searchParams.get('page')??0),Number(url.searchParams.get('size')??20)));
    if(url.pathname.endsWith(`/admin/jobs/${jobId}`))return service(job);
    if(url.pathname.endsWith('/history')&&url.pathname.includes('/jobs/'))return service(page([{id:logId,jobPostId:jobId,actorId:adminId,action:'UNHIDE',reason:'Test reason',createdAt:when}]));
    if(url.pathname.endsWith('/admin/companies'))return service({content:[company],page:0,size:100,totalElements:1,totalPages:1});
    if(url.pathname.endsWith(`/admin/companies/${companyId}`))return service(company);
    if(url.pathname.endsWith('/skills'))return service([{skillId:42,skillName:'TypeScript'}]);
    if(url.pathname.endsWith('/documents'))return service([]);
    return new Response(null,{status:404});
  }));
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});

test('users map list, roles, status, search and pagination without leaking private fields',async()=>{
  const response=await handleAdminUsersService(request('users?q=Test&role=candidate&status=locked&page=2&pageSize=10'),base);
  expect(response.status).toBe(200);const body=await response.json();
  expect(body.items[0]).toMatchObject({id:userId,fullName:'Test candidate',role:'candidate',roles:['candidate'],status:'active'});
  expect(body.meta).toMatchObject({page:2,pageSize:10});expect(JSON.stringify(body)).not.toContain('must-not-leak');
  const sent=calls.find(c=>c.url.pathname.endsWith('/admin/users'))!.url.searchParams;
  expect(Object.fromEntries(sent)).toMatchObject({q:'Test',role:'CANDIDATE',status:'DISABLED',page:'1',size:'10',sort:'createdAt,desc'});
});
test('user detail reads real fields and prioritises ADMIN in multiple roles',async()=>{
  override=url=>url.pathname.endsWith(`/admin/users/${userId}`)?auth({...user,roles:['RECRUITER','ADMIN']}):undefined;
  const response=await handleAdminUsersService(request('users/'+userId),base);
  expect(await response.json()).toMatchObject({role:'admin',roles:['recruiter','admin']});
});
test('user history maps moderation events and strips old/new sensitive snapshots',async()=>{
  const response=await handleAdminUsersService(request(`users/${userId}/activity?page=2&pageSize=10`),base);
  const body=await response.json();expect(response.status).toBe(200);
  expect(body.items[0]).toMatchObject({action:'user.lock',actorName:'Test admin',metadata:{reason:'Test reason'}});
  expect(JSON.stringify(body)).not.toContain('must-not-leak');
  expect(calls.some(c=>c.url.pathname.endsWith('/history')&&c.url.searchParams.get('page')==='1')).toBe(true);
});
for(const action of ['lock','unlock'] as const)test(`user ${action} rewrites POST to PATCH with reason and validates returned identity`,async()=>{
  const response=await handleAdminUsersService(request(`users/${userId}/${action}`,'POST',action==='lock'?{reason:'Test reason'}:{note:'Test reason'}),base);
  expect(response.status).toBe(200);const body=await response.json();
  expect(body.status).toBe(action==='lock'?'locked':'active');
  expect(calls.find(c=>c.method==='PATCH')).toMatchObject({body:{reason:'Test reason'}});
});
for(const body of [{reason:'no'},{reason:'x'.repeat(501)},{reason:'valid reason',roles:['ADMIN']}])test('invalid user write payload never reaches upstream',async()=>{
  const response=await handleAdminUsersService(request(`users/${userId}/lock`,'POST',body),base);
  expect(response.status).toBe(422);expect(calls.some(c=>c.method==='PATCH')).toBe(false);
});
for(const value of ['?q=x','?page=0','?role=owner','?unknown=value'])test('unsupported user filters are rejected: '+value,async()=>{
  expect((await handleAdminUsersService(request('users'+value),base)).status).toBe(422);
});
for(const actor of ['CANDIDATE','RECRUITER'])test(actor+' cannot call real admin adapters',async()=>{
  role=actor;
  expect((await handleAdminUsersService(request('users'),base)).status).toBe(403);
  expect((await handleAdminJobsService(request('jobs'),base)).status).toBe(403);
  expect(calls.every(c=>c.url.pathname.endsWith('/auth/me'))).toBe(true);
});
for(const headers of [{"x-csrf-token":''},{origin:'https://evil.example'},{'sec-fetch-site':'cross-site'}] as Record<string,string>[])test('unsafe writes are refused before mutation',async()=>{
  expect((await handleAdminUsersService(request(`users/${userId}/lock`,'POST',{reason:'Test reason'},headers),base)).status).toBe(403);
  expect((await handleAdminJobsService(request(`jobs/${jobId}/reject`,'POST',{reason:'Test reason'},headers),base)).status).toBe(403);
  expect(calls.some(c=>c.method==='PATCH')).toBe(false);
});
test('missing session is 401 and cannot reach backend',async()=>{
  expect((await handleAdminUsersService(request('users','GET',undefined,{cookie:''}),base)).status).toBe(401);
  expect(calls).toHaveLength(0);
});
for(const status of [404,409,429,500,502])test('upstream failure never falls back to mock: '+status,async()=>{
  override=url=>url.pathname.endsWith('/admin/users')?Response.json({password:'must-not-leak'},{status}):undefined;
  const response=await handleAdminUsersService(request('users'),base);
  expect(response.status).toBe(status>=500||status===404?503:status);
  expect(JSON.stringify(await response.json())).not.toContain('must-not-leak');
});
test('unknown user enum, malformed data and wrong user IDs fail closed',async()=>{
  for(const data of [{...user,status:'UNKNOWN'},{...user,roles:[]},{...user,id:adminId}]){
    override=url=>url.pathname.endsWith(`/admin/users/${userId}`)?auth(data):undefined;
    expect((await handleAdminUsersService(request('users/'+userId),base)).status).toBe(503);
  }
});
test('two concurrent account writes forward exactly one PATCH',async()=>{
  let release!:()=>void;const gate=new Promise<void>(r=>{release=r;});
  override=(url,init)=>init?.method==='PATCH'&&url.pathname.endsWith('/lock')?gate.then(()=>auth({user:{...user,status:'DISABLED',lockedAt:when},ownedCompanyIds:[]})):undefined;
  const first=handleAdminUsersService(request(`users/${userId}/lock`,'POST',{reason:'Test reason'}),base);
  await vi.waitFor(()=>expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1));
  expect((await handleAdminUsersService(request(`users/${userId}/lock`,'POST',{reason:'Test reason'}),base)).status).toBe(409);
  release();expect((await first).status).toBe(200);
});
for(const [status,expected] of [['PENDING_REVIEW','pending_review'],['HIDDEN','hidden'],['EXPIRED','expired'],['PAUSED','paused']] as const)test('job enum is preserved: '+status,async()=>{
  override=url=>url.pathname.endsWith('/admin/jobs')?service(page([{...job,status}])):undefined;
  const response=await handleAdminJobsService(request('jobs'),base);expect(response.status).toBe(200);
  expect((await response.json()).items[0]).toMatchObject({status:expected,company:{name:'Test company'}});
});
test('job filters, null draft fields, skill names and history are mapped at BFF',async()=>{
  const list=await handleAdminJobsService(request('jobs?page=2&pageSize=10&q=Engineer&status=expired&companyId='+companyId),base);
  expect(list.status).toBe(200);
  expect(calls.find(c=>c.url.pathname.endsWith('/admin/jobs'))!.url.searchParams.get('status')).toBe('EXPIRED');
  override=url=>url.pathname.endsWith(`/admin/jobs/${jobId}`)?service({...job,skillIds:[42],experienceLevel:'EXPERT',jobType:'CONTRACT'}):undefined;
  const detail=await handleAdminJobsService(request('jobs/'+jobId),base);expect(detail.status).toBe(200);
  const body=await detail.json();expect(body).toMatchObject({level:'expert',workType:'contract',skills:['TypeScript'],history:[{action:'unhide',actorName:adminId}]});
  expect(body.description).toBe('');
});
for(const action of ['approve','reject','hide','lock','soft-delete'])test('job '+action+' forwards supported method/body and confirms upstream result',async()=>{
  override=(_url,init)=>init?.method==='PATCH'||init?.method==='POST'?service({...job,status:action==='approve'?'ACTIVE':action==='reject'?'REJECTED':'HIDDEN',isDeleted:action==='soft-delete'}):undefined;
  const response=await handleAdminJobsService(request(`jobs/${jobId}/${action}`,'POST',action==='approve'?{note:'Test reason'}:{reason:'Test reason'}),base);
  expect(response.status).toBe(action==='soft-delete'?204:200);
  const sent=calls.find(c=>c.method===(action==='soft-delete'?'POST':'PATCH'))!;
  expect(sent.url.pathname).toBe(`/api/v1/admin/jobs/${jobId}/${action==='lock'?'hide':action}`);
  expect(sent.url.search).toBe('');expect(sent.body).toEqual({reason:'Test reason'});
});
test('deleted job is read-only and unknown state cannot be coerced to open',async()=>{
  override=url=>url.pathname.endsWith(`/admin/jobs/${jobId}`)?service({...job,isDeleted:true}):undefined;
  const response=await handleAdminJobsService(request('jobs/'+jobId),base);
  expect(await response.json()).toMatchObject({isDeleted:true,availableActions:[]});
  override=url=>url.pathname.endsWith(`/admin/jobs/${jobId}`)?service({...job,status:'UNKNOWN'}):undefined;
  expect((await handleAdminJobsService(request('jobs/'+jobId),base)).status).toBe(503);
});
test('soft-delete cannot report success when upstream did not mark deletion',async()=>{
  override=(_url,init)=>init?.method==='POST'?service(job):undefined;
  expect((await handleAdminJobsService(request(`jobs/${jobId}/soft-delete`,'POST',{reason:'Test reason'}),base)).status).toBe(503);
});
for(const action of ['suspend','restore'])test('company '+action+' uses PATCH and preserves verification state',async()=>{
  override=(url,init)=>url.pathname.endsWith('/'+action)&&init?.method==='PATCH'?service({...company,status:action==='suspend'?'SUSPENDED':'ACTIVE'}):undefined;
  const response=await handleAdminCompanyVerification(request(`companies/${companyId}/${action}`,'POST',action==='suspend'?{reason:'Test reason'}:{note:'Test reason'}),base);
  expect(response.status).toBe(200);const body=await response.json();
  expect(body.verificationStatus).toBe(action==='suspend'?'suspended':'verified');
  expect(body.availableActions).toEqual([action==='suspend'?'restore':'suspend']);
  expect(calls.find(c=>c.method==='PATCH')).toMatchObject({body:{reason:'Test reason'}});
});

test('approval accepts optional note and repeated filters are rejected',async()=>{
  override=(url,init)=>init?.method==='PATCH'&&url.pathname.endsWith('/approve')?service({...job,status:'ACTIVE'}):undefined;
  expect((await handleAdminJobsService(request(`jobs/${jobId}/approve`,'POST',{}),base)).status).toBe(200);
  expect(calls.find(c=>c.method==='PATCH')?.body).toEqual({});
  expect((await handleAdminJobsService(request('jobs?status=open&status=hidden'),base)).status).toBe(422);
  expect((await handleAdminUsersService(request('users?page=1&page=2'),base)).status).toBe(422);
});

test('wrong post-mutation account state cannot be reported as success',async()=>{
  override=(url,init)=>init?.method==='PATCH'&&url.pathname.endsWith('/lock')?auth({user,ownedCompanyIds:[]}):undefined;
  expect((await handleAdminUsersService(request(`users/${userId}/lock`,'POST',{reason:'Test reason'}),base)).status).toBe(503);
});
test('wrong post-mutation job state cannot be reported as success',async()=>{
  override=(url,init)=>init?.method==='PATCH'&&url.pathname.endsWith('/approve')?service(job):undefined;
  expect((await handleAdminJobsService(request(`jobs/${jobId}/approve`,'POST',{note:'Test reason'}),base)).status).toBe(503);
});

test('paginated skill responses resolve names across pages instead of failing global job lists',async()=>{
  override=url=>url.pathname.endsWith('/admin/jobs')?service(page([{...job,skillIds:[42,43]}])):url.pathname.endsWith('/skills')?service(page(url.searchParams.get('page')==='1'?[{skillId:43,skillName:'Java'}]:[{skillId:42,skillName:'TypeScript'}],Number(url.searchParams.get('page')??0),100,101,2)):undefined;
  const response=await handleAdminJobsService(request('jobs'),base);
  expect(response.status).toBe(200);expect((await response.json()).items[0].skills).toEqual(['TypeScript','Java']);
  expect(calls.filter(c=>c.url.pathname.endsWith('/skills'))).toHaveLength(2);
});


test('backend drafts may omit a title and reference canonical legacy Java company UUIDs',async()=>{
  override=url=>url.pathname.endsWith('/admin/jobs')?service(page([{...job,status:'DRAFT',title:null,companyId:'00000000-0000-0000-0000-000000000002'}])):undefined;
  const response=await handleAdminJobsService(request('jobs'),base);
  expect(response.status).toBe(200);
  expect((await response.json()).items[0]).toMatchObject({title:'Chưa có tiêu đề',status:'draft',company:{id:'00000000-0000-0000-0000-000000000002'}});
  override=url=>url.pathname.endsWith('/admin/jobs')?service(page([{...job,companyId:'not-a-uuid'}])):undefined;
  expect((await handleAdminJobsService(request('jobs'),base)).status).toBe(503);
});

test('role updates map the complete set to backend PUT and verify the persisted roles', async()=>{
  override=(url,init)=>url.pathname.endsWith('/roles')&&init?.method==='PUT'?auth({...user,roles:['CANDIDATE','RECRUITER']}):undefined;
  const response=await handleAdminUsersService(request(`users/${userId}/role`,'PUT',{roles:['candidate','recruiter'],reason:'Local role test'}),base);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({roles:['candidate','recruiter'],role:'recruiter'});
  expect(calls.find(call=>call.method==='PUT')).toMatchObject({body:{roles:['CANDIDATE','RECRUITER'],reason:'Local role test'}});
});
for(const body of [{roles:[],reason:'Test reason'},{roles:['owner'],reason:'Test reason'},{roles:['candidate','candidate'],reason:'Test reason'},{roles:['candidate'],reason:'no'},{roles:['candidate'],reason:'Test reason',isAdmin:true}]) test('invalid role payload cannot reach backend: '+JSON.stringify(body),async()=>{
  expect((await handleAdminUsersService(request(`users/${userId}/role`,'PUT',body),base)).status).toBe(422);
  expect(calls.some(call=>call.method==='PUT')).toBe(false);
});
test('role update rejects absent CSRF and non-ADMIN accounts',async()=>{
  const body={roles:['recruiter'],reason:'Test reason'};
  expect((await handleAdminUsersService(request(`users/${userId}/role`,'PUT',body,{'x-csrf-token':''}),base)).status).toBe(403);
  role='CANDIDATE';expect((await handleAdminUsersService(request(`users/${userId}/role`,'PUT',body),base)).status).toBe(403);
  expect(calls.some(call=>call.method==='PUT')).toBe(false);
});
test('role backend conflicts are not retried or reported as success',async()=>{
  override=url=>url.pathname.endsWith('/roles')?Response.json({error:{code:'USER_OWNS_COMPANY'}},{status:409}):undefined;
  expect((await handleAdminUsersService(request(`users/${userId}/role`,'PUT',{roles:['candidate'],reason:'Test reason'}),base)).status).toBe(409);
  expect(calls.filter(call=>call.method==='PUT')).toHaveLength(1);
});
test('incorrect backend roles cannot be acknowledged',async()=>{
  override=url=>url.pathname.endsWith('/roles')?auth(user):undefined;
  expect((await handleAdminUsersService(request(`users/${userId}/role`,'PUT',{roles:['recruiter'],reason:'Test reason'}),base)).status).toBe(503);
});
test('unhide maps restore note to PATCH unhide and accepts only PAUSED response',async()=>{
  override=url=>url.pathname.endsWith('/unhide')?service({...job,status:'PAUSED'}):undefined;
  const response=await handleAdminJobsService(request(`jobs/${jobId}/restore`,'POST',{note:'Local unhide test'}),base);
  expect(response.status).toBe(200);expect((await response.json()).status).toBe('paused');
  expect(calls.find(call=>call.method==='PATCH')).toMatchObject({body:{reason:'Local unhide test'}});
  expect(calls.find(call=>call.method==='PATCH')?.url.pathname).toBe(`/api/v1/admin/jobs/${jobId}/unhide`);
});
test('unhide cannot pretend the job was published or retry an invalid transition',async()=>{
  override=url=>url.pathname.endsWith('/unhide')?service({...job,status:'ACTIVE'}):undefined;
  expect((await handleAdminJobsService(request(`jobs/${jobId}/restore`,'POST',{note:'Local unhide test'}),base)).status).toBe(503);
  expect(calls.filter(call=>call.method==='PATCH')).toHaveLength(1);
});
test('unhide requires CSRF and rejects unsupported payloads',async()=>{
  expect((await handleAdminJobsService(request(`jobs/${jobId}/restore`,'POST',{note:'Valid reason'},{'x-csrf-token':''}),base)).status).toBe(403);
  expect((await handleAdminJobsService(request(`jobs/${jobId}/restore`,'POST',{note:'no'}),base)).status).toBe(422);
  role='RECRUITER';expect((await handleAdminJobsService(request(`jobs/${jobId}/restore`,'POST',{note:'Valid reason'}),base)).status).toBe(403);
  expect(calls.some(call=>call.method==='PATCH')).toBe(false);
});
test('company detail includes jobs count and only its own persisted audit history',async()=>{
  override=url=>url.pathname.endsWith('/admin/jobs')?service(page([],0,1,4,4)):url.pathname.endsWith('/admin/audit-logs')?service({content:[{resourceId:companyId,action:'SUSPEND',description:'Test suspension',actorId:adminId,createdAt:when},{resourceId:userId,action:'RESTORE',createdAt:when}],totalPages:1}):undefined;
  const response=await handleAdminCompanyVerification(request(`companies/${companyId}`),base);const data=await response.json();
  expect(response.status).toBe(200);expect(data).toMatchObject({jobCount:4,jobCountAvailable:true,historyAvailable:true,history:[{action:'suspend',reason:'Test suspension'}]});
  expect(data.history).toHaveLength(1);
  expect(calls.find(call=>call.url.pathname.endsWith('/admin/jobs'))?.url.searchParams.get('companyId')).toBe(companyId);
});
test('company dependent service failure remains unavailable, not zero or empty success',async()=>{
  override=url=>url.pathname.endsWith('/admin/jobs')||url.pathname.endsWith('/admin/audit-logs')?new Response(null,{status:503}):undefined;
  const response=await handleAdminCompanyVerification(request(`companies/${companyId}`),base);const data=await response.json();
  expect(response.status).toBe(200);expect(data).toMatchObject({jobCountAvailable:false,historyAvailable:false});
  expect(data.jobCount).toBeUndefined();expect(data.history).toBeUndefined();
});

test('admin includeDeleted filter forwards true and keeps deleted records read-only',async()=>{
  override=url=>url.pathname.endsWith('/admin/jobs')?service(page([{...job,isDeleted:true}])):undefined;
  const response=await handleAdminJobsService(request('jobs?includeDeleted=true'),base);
  expect(response.status).toBe(200);const data=await response.json();expect(data.items[0]).toMatchObject({isDeleted:true,availableActions:[]});
  expect(calls.find(call=>call.url.pathname.endsWith('/admin/jobs'))?.url.searchParams.get('includeDeleted')).toBe('true');
});
test('admin false includeDeleted does not coerce to true or accept deleted rows',async()=>{
  override=url=>url.pathname.endsWith('/admin/jobs')?service(page([{...job,isDeleted:true}])):undefined;
  expect((await handleAdminJobsService(request('jobs?includeDeleted=false'),base)).status).toBe(503);
  expect(calls.find(call=>call.url.pathname.endsWith('/admin/jobs'))?.url.searchParams.has('includeDeleted')).toBe(false);
});
test('admin job counters retain a real zero and reject negative upstream values',async()=>{
  override=url=>url.pathname.endsWith(`/admin/jobs/${jobId}`)?service({...job,viewCount:0,applicationCount:7}):undefined;
  const response=await handleAdminJobsService(request(`jobs/${jobId}`),base);expect(response.status).toBe(200);expect((await response.json()).stats).toEqual({viewCount:0,applicationCount:7});
  override=url=>url.pathname.endsWith(`/admin/jobs/${jobId}`)?service({...job,viewCount:-1}):undefined;
  expect((await handleAdminJobsService(request(`jobs/${jobId}`),base)).status).toBe(503);
});
