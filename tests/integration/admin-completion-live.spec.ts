import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

function setup() {
  expect(process.env.TALENTAI_FRONTEND_URL).toBe('http://localhost:3100');
  expect(readFileSync('.env.local','utf8')).toMatch(/^BACKEND_API_URL=http:\/\/localhost:(?:8000|18000)\/api\/v1\r?$/m);
  const fixture = JSON.parse(readFileSync(process.env.TALENTAI_ADMIN_FIXTURE_FILE!, 'utf8')) as {isolatedOnly:boolean;candidateId:string;candidateEmail:string;recruiterEmail:string;companyId:string;jobs:{hide:string}};
  expect(fixture.isolatedOnly).toBe(true);
  const values = Object.fromEntries(readFileSync(process.env.TALENTAI_ADMIN_ENV_FILE!,'utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#')&&line.includes('=')).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
  return {fixture, values};
}
async function login(page:Page,role:'admin'|'candidate'|'recruiter') {
  const {fixture,values}=setup();
  await page.context().clearCookies();
  const response=await page.request.post('/api/bff/auth/login',{timeout:90_000,data:{email:role==='admin'?values.ADMIN_DEV_EMAIL:fixture[role==='candidate'?'candidateEmail':'recruiterEmail'],password:values.ADMIN_DEV_PASSWORD,role},headers:{Origin:'http://localhost:3100'}});
  expect(response.status(),'Private local login; credentials withheld').toBe(200);
  await page.route('**/api/bff/**',async route=>{await new Promise(resolve=>setTimeout(resolve,2500));await route.continue();});
}
async function write(page:Page,path:string,body:unknown,method='POST') {
  const csrf=await (await page.request.get('/api/bff/auth/csrf',{timeout:90_000})).json();
  return page.request.fetch(path,{timeout:90_000,method,data:body,headers:{Origin:'http://localhost:3100','X-CSRF-Token':csrf.csrfToken}});
}
async function logout(page:Page) {
  expect((await write(page,'/api/bff/auth/logout',{})).status()).toBe(204);
  expect((await page.request.get('/api/bff/me')).status()).toBe(401);
}
const responseFor=(page:Page,path:string,method='GET')=>page.waitForResponse(r=>new URL(r.url()).pathname===path&&r.request().method()===method,{timeout:90_000});

test('real isolated Admin: roles, unhide, company history/count and reported hidden job',async({page},info)=>{
  test.setTimeout(600_000);
  const {fixture}=setup();await login(page,'admin');
  const userPath='/api/bff/admin/users/'+fixture.candidateId, jobPath='/api/bff/admin/jobs/'+fixture.jobs.hide;
  try {
    let response=responseFor(page,userPath);await page.goto('/admin/users/'+fixture.candidateId,{waitUntil:'domcontentloaded'});expect((await response).status()).toBe(200);
    for(const addAdmin of [true,false]) {
      await page.getByRole('button',{name:'Đổi vai trò',exact:true}).click();
      const checkbox=page.getByRole('checkbox',{name:'Quản trị viên',exact:true});
      if(addAdmin)await checkbox.check();else await checkbox.uncheck();
      await page.locator('#admin-roles-reason').fill('Browser isolated role roundtrip: '+addAdmin);
      await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
      let writes=0;const listener=(request: {url:()=>string;method:()=>string})=>{if(new URL(request.url()).pathname===userPath+'/role'&&request.method()==='PUT')writes++;};page.on('request',listener);
      response=responseFor(page,userPath+'/role','PUT');
      await page.getByRole('button',{name:'Xác nhận đổi vai trò',exact:true}).evaluate((element:HTMLButtonElement)=>{element.click();element.click();});
      expect((await response).status()).toBe(200);await expect(page.locator('#admin-roles-reason')).toHaveCount(0);expect(writes).toBe(1);page.off('request',listener);
      response=responseFor(page,userPath);await page.reload({waitUntil:'domcontentloaded'});expect((await response).status()).toBe(200);
      const persisted=await (await page.request.get(userPath,{timeout:90_000})).json();expect(persisted.roles.includes('admin')).toBe(addAdmin);
    }
    await expect(page.locator('.admin-user-history')).toContainText('Đổi vai trò tài khoản');
    await page.screenshot({path:info.outputPath('real-role-editor-result.png'),fullPage:true});
    let responseJob=responseFor(page,jobPath);await page.goto('/admin/jobs/'+fixture.jobs.hide,{waitUntil:'domcontentloaded'});expect((await responseJob).status()).toBe(200);
    await page.getByRole('button',{name:'Mở ẩn tin',exact:true}).click();
    await page.locator('#admin-job-reason').fill('Browser isolated unhide roundtrip');await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
    responseJob=responseFor(page,jobPath+'/restore','POST');await page.locator('.admin-access-panel').getByRole('button',{name:'Xác nhận',exact:true}).click();expect((await responseJob).status()).toBe(200);
    responseJob=responseFor(page,jobPath);await page.reload({waitUntil:'domcontentloaded'});expect((await responseJob).status()).toBe(200);
    await expect(page.locator('.admin-users-heading')).toContainText('Tạm dừng');await expect(page.locator('.admin-user-history')).toContainText('Browser isolated unhide roundtrip');
    expect((await write(page,jobPath+'/hide',{reason:'Restore hidden isolated fixture after browser check'})).status()).toBe(200);
    const companyPath='/api/bff/admin/companies/'+fixture.companyId;
    response=responseFor(page,companyPath);await page.goto('/admin/companies/'+fixture.companyId,{waitUntil:'domcontentloaded'});const company=await (await response).json();expect(company.historyAvailable).toBe(true);expect(company.jobCountAvailable).toBe(true);
    await expect(page.locator('.admin-user-history li').first()).toBeVisible();await expect(page.locator('.admin-user-fields')).toContainText(String(company.jobCount));
    const report=JSON.parse(readFileSync(process.env.TALENTAI_ADMIN_REPORT_FIXTURE_FILE!,'utf8')) as {reportId:string;isolatedOnly:boolean};expect(report.isolatedOnly).toBe(true);
    const paths:string[]=[];page.on('request',request=>paths.push(new URL(request.url()).pathname));
    response=responseFor(page,jobPath);await page.goto('/admin/reports/'+report.reportId,{waitUntil:'domcontentloaded'});expect((await response).status()).toBe(200);
    await expect(page.locator('[aria-labelledby=reported-job-title]')).toContainText('Mô tả công việc');
    await expect(page.locator('[aria-labelledby=reported-job-title] a')).toHaveAttribute('href','/admin/jobs/'+fixture.jobs.hide);
    expect(paths).not.toContain('/api/bff/jobs/'+fixture.jobs.hide);
    await page.screenshot({path:info.outputPath('real-hidden-report-preview.png'),fullPage:true});
    response=responseFor(page,'/api/bff/admin/stats/overview');await page.goto('/admin/dashboard',{waitUntil:'domcontentloaded'});expect((await response).status()).toBe(200);await expect(page.locator('.admin-cards')).toBeVisible();
    await page.setViewportSize({width:375,height:812});await page.goto('/admin/users/'+fixture.candidateId,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Đổi vai trò',exact:true}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath('real-role-editor-mobile.png'),fullPage:true});
  } finally {
    const user=await (await page.request.get(userPath,{timeout:90_000})).json();if(user.roles?.includes('admin'))await write(page,userPath+'/role',{roles:['candidate'],reason:'Restore isolated fixture roles after browser test'},'PUT');
    const job=await (await page.request.get(jobPath,{timeout:90_000})).json();if(job.status==='paused')await write(page,jobPath+'/hide',{reason:'Restore isolated fixture visibility after browser test'});
    await logout(page);
  }
});

for(const role of ['candidate','recruiter'] as const)test('real '+role+' auth, role routes and logout remain intact',async({page})=>{
  test.setTimeout(240_000);await login(page,role);
  const prefix=role==='candidate'?'/candidate':'/recruiter';
  await page.goto(prefix+'/dashboard',{waitUntil:'domcontentloaded'});await expect(page).toHaveURL(new RegExp(prefix+'/dashboard$'));await expect(page.locator('main').first()).toBeVisible();
  expect((await page.request.get('/api/bff/admin/users?page=1&pageSize=1')).status()).toBe(403);
  if(role==='candidate')expect((await page.request.get('/api/bff/candidate/profile')).status()).toBe(200);
  else expect((await page.request.get('/api/bff/recruiter/company')).status()).toBe(200);
  await page.goto('/admin/users',{waitUntil:'domcontentloaded'});await expect(page).toHaveURL(/\/admin\/login$/);
  await logout(page);await page.goto(prefix+'/dashboard',{waitUntil:'domcontentloaded'});await expect(page).toHaveURL(/\/login(?:\?|$)/);
});


test('local real Candidate/Employer reads and protected Admin role transitions', async ({page}) => {
  test.setTimeout(360_000);
  const {fixture}=setup();
  await login(page,'candidate');
  for(const path of ['/api/bff/jobs?page=1&pageSize=2','/api/bff/candidate/saved-jobs?page=1&pageSize=2']) {
    const result=await page.request.get(path,{timeout:90_000});
    expect(result.status(),path+' with real Jobs data').toBe(200);
  }
  await logout(page);
  await login(page,'recruiter');
  const postings=await page.request.get('/api/bff/recruiter/jobs?page=1&pageSize=2',{timeout:90_000});
  expect(postings.status(),'Real recruiter Jobs through BFF').toBe(200);
  await logout(page);
  await login(page,'admin');
  const csrf=await (await page.request.get('/api/bff/auth/csrf')).json();
  const origin=await page.request.put('/api/bff/admin/users/'+fixture.candidateId+'/role',{data:{roles:['candidate'],reason:'Negative Origin local integration'},headers:{Origin:'https://invalid.example','X-CSRF-Token':csrf.csrfToken}});
  expect(origin.status()).toBe(403);
  const ownerPath='/api/bff/admin/users/'+JSON.parse(readFileSync(process.env.TALENTAI_ADMIN_FIXTURE_FILE!,'utf8')).recruiterId;
  try {
    const owner=await write(page,ownerPath+'/role',{roles:['candidate'],reason:'Negative owned-company role removal'},'PUT');
    expect(owner.status(),'Backend prevents removing RECRUITER from company owner').toBe(409);
  } finally {
    const saved=await (await page.request.get(ownerPath)).json();
    if(JSON.stringify(saved.roles)!==JSON.stringify(['recruiter']))await write(page,ownerPath+'/role',{roles:['recruiter'],reason:'Restore isolated owner role after negative test'},'PUT');
    await logout(page);
  }
});


test.afterEach(async ({page}) => {
  const response=await page.request.get('/api/bff/auth/csrf').catch(()=>null);
  if(response?.ok()) {
    const csrf=await response.json();
    await page.request.post('/api/bff/auth/logout',{data:{},headers:{Origin:'http://localhost:3100','X-CSRF-Token':csrf.csrfToken}}).catch(()=>undefined);
  }
});
