import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { handleAdminLocations } from '@/server/bff/admin/locations-service';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
const root='http://gateway.test/api/v1', token='locations-unit-test', uid='10000000-0000-4000-8000-000000000001';
const row={id:7,name:'Địa điểm test',region:'Miền test'};
function request(method='GET',suffix='',body?:unknown,headers:Record<string,string>={}) { return new Request('http://localhost/api/bff/admin/catalog/locations'+suffix,{method,headers:{cookie:'access_token='+token,Origin:'http://localhost','X-CSRF-Token':csrfTokenFor({access:token}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})}); }
function network(role='ADMIN',business?: (path:string,init?:RequestInit)=>Response|Promise<Response>) {return vi.spyOn(globalThis,'fetch').mockImplementation(async (url,init)=>{
  const path=new URL(String(url)).pathname;
  if(path.endsWith('/auth/me'))return Response.json({success:true,data:{profile:{id:uid,email:'locations@talentai.test',displayName:'Test',status:'ACTIVE',roles:[role]}}});
  if(business)return business(path,init);
  if(path.endsWith('/usage'))return Response.json({code:200,data:{locationId:7,inUse:true,companyCount:2}});
  return Response.json({code:200,data:path.endsWith('/7')?row:[row]});
});}
beforeEach(()=>{vi.stubEnv('DATA_MODE','mock');vi.stubEnv('ADMIN_DATA_MODE','real');vi.stubEnv('ADMIN_CATALOG_DATA_MODE','real');});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
test('reads the Admin list, maps region and paginates the complete response',async()=>{
  const fetch=network('ADMIN',()=>Response.json({code:200,data:[row,{...row,id:8,name:'Khác'}]}));
  const response=await handleAdminLocations(request('GET','?page=2&pageSize=1'),root);
  expect(await response.json()).toMatchObject({items:[{id:'8',region:'Miền test'}],meta:{page:2,totalItems:2,totalPages:2}});
  expect(fetch.mock.calls[1][0]).toBe(root+'/admin/locations');
});
test('name search uses actual full list and does not fabricate status filters',async()=>{
  network();expect((await (await handleAdminLocations(request('GET','?q=không%20có'),root)).json()).items).toEqual([]);
  expect((await handleAdminLocations(request('GET','?isActive=false'),root)).status).toBe(422);
});
test('catalog real mode works independently of other Admin mock areas',async()=>{
  vi.stubEnv('ADMIN_DATA_MODE','mock');network();expect((await handleAdminLocations(request(),root)).status).toBe(200);
});
test.each(['page=0','pageSize=101','q='+('a'.repeat(151)),'parentId=1','page=1&page=2'])('rejects unsupported list query %s',async query=>{
  const fetch=network();expect((await handleAdminLocations(request('GET','?'+query),root)).status).toBe(422);expect(fetch).toHaveBeenCalledTimes(1);
});
test('detail calls real detail and usage; maps company count',async()=>{
  network();const response=await handleAdminLocations(request('GET','/7'),root,'7');expect(await response.json()).toMatchObject({id:'7',usageCount:2,region:'Miền test'});
});
test('rejects mismatched usage ID or contradictory count',async()=>{
  network('ADMIN',path=>Response.json({code:200,data:path.endsWith('/usage')?{locationId:8,inUse:true,companyCount:0}:row}));
  expect((await handleAdminLocations(request('GET','/7'),root,'7')).status).toBe(503);
});
test('create trims/maps only real fields and returns persisted server ID',async()=>{
  const fetch=network('ADMIN',()=>Response.json({code:200,data:row},{status:201}));
  const response=await handleAdminLocations(request('POST','',{name:' Địa điểm test ',region:' Miền test ',isActive:true}),root);
  expect(response.status).toBe(201);expect(await response.json()).toMatchObject({id:'7',region:'Miền test'});
  expect(JSON.parse(fetch.mock.calls[1][1]!.body as string)).toEqual({name:row.name,region:row.region});
  expect(fetch.mock.calls[1][1]!.headers).toMatchObject({Authorization:'Bearer '+token});
});
test('update clears region explicitly and validates returned ID',async()=>{
  const fetch=network('ADMIN',()=>Response.json({code:200,data:{...row,region:null}}));
  expect((await handleAdminLocations(request('PUT','/7',{name:row.name,region:'',isActive:true}),root,'7')).status).toBe(200);
  expect(JSON.parse(fetch.mock.calls[1][1]!.body as string).region).toBeNull();
  expect((await handleAdminLocations(request('PUT','/8',{name:row.name,isActive:true}),root,'8')).status).toBe(503);
});
test.each([{name:' ',isActive:true},{name:'a'.repeat(256),isActive:true},{name:'Test',region:'a'.repeat(101),isActive:true},{name:'Test',isActive:false},{name:'Test',isActive:true,parentId:'2'},{name:'Test',isActive:true,aliases:['alias']}])('rejects invalid or unsupported write %#',async input=>{
  const fetch=network();expect((await handleAdminLocations(request('POST','',input),root)).status).toBe(422);expect(fetch).toHaveBeenCalledTimes(1);
});
test('accepts the Backend name limit of255 characters',async()=>{
  network('ADMIN',()=>Response.json({code:200,data:{...row,name:'a'.repeat(255),region:null}},{status:201}));
  expect((await handleAdminLocations(request('POST','',{name:'a'.repeat(255),isActive:true}),root)).status).toBe(201);
});
test('delete acknowledges only confirmed Backend success',async()=>{
  network('ADMIN',()=>Response.json({code:200,data:null}));expect((await handleAdminLocations(request('DELETE','/7'),root,'7')).status).toBe(204);
});
test.each([404,409,429,503])('preserves real failure status %s without mock or false success',async status=>{
  network('ADMIN',()=>Response.json({error:{code:'LOCATION_IN_USE'}},{status}));
  expect((await handleAdminLocations(request('DELETE','/7'),root,'7')).status).toBe(status);
});
test.each(['CANDIDATE','RECRUITER'])('rejects non-Admin %s before calling Company',async role=>{
  const fetch=network(role);expect((await handleAdminLocations(request(),root)).status).toBe(403);expect(fetch).toHaveBeenCalledTimes(1);
});
test('rejects anonymous, missing CSRF and wrong Origin',async()=>{
  network();expect((await handleAdminLocations(new Request('http://localhost/api/bff/admin/catalog/locations'),root)).status).toBe(401);
  expect((await handleAdminLocations(request('POST','',{name:'Test',isActive:true},{'X-CSRF-Token':''}),root)).status).toBe(403);
  expect((await handleAdminLocations(request('POST','',{name:'Test',isActive:true},{Origin:'https://wrong.invalid'}),root)).status).toBe(403);
});
test('malformed upstream or mismatched persisted data fails closed',async()=>{
  network('ADMIN',()=>Response.json({code:200,data:{...row,name:'Different'}}));expect((await handleAdminLocations(request('POST','',{name:row.name,isActive:true}),root)).status).toBe(503);
});
