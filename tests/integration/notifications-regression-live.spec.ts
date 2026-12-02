import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('existing Candidate and Recruiter notifications still display their real private mailbox',async({browser})=>{
  test.setTimeout(240_000);
  const privateFile=process.env.TALENTAI_ADMIN_ENV_FILE, fixtureFile=process.env.TALENTAI_ADMIN_FIXTURE_FILE, evidenceFile=process.env.TALENTAI_NOTIFICATION_EVIDENCE_FILE;
  test.skip(!privateFile||!fixtureFile||!evidenceFile,'Requires explicitly isolated real notification evidence.');
  const fixture=JSON.parse(readFileSync(fixtureFile!,'utf8')) as {isolatedOnly:boolean;candidateEmail:string;recruiterEmail:string};expect(fixture.isolatedOnly).toBe(true);
  const evidence=JSON.parse(readFileSync(evidenceFile!,'utf8')) as {marker:string;ids:{candidate:string;recruiter:string}};
  const values=Object.fromEntries(readFileSync(privateFile!,'utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#')&&line.includes('=')).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
  for(const role of ['candidate','recruiter'] as const){
    const context=await browser.newContext({baseURL:'http://localhost:3100'}),page=await context.newPage();
    try{
      const login=await context.request.post('/api/bff/auth/login',{headers:{Origin:'http://localhost:3100'},data:{email:fixture[role+'Email' as 'candidateEmail'|'recruiterEmail'],password:values.ADMIN_DEV_PASSWORD,role}});
      if(login.status()!==200)throw new Error('Private fixture login failed; credentials withheld.');
      if(role==='candidate'){
        const inbox=page.waitForResponse(result=>new URL(result.url()).pathname==='/api/bff/notifications'&&result.request().method()==='GET');
        await page.goto('/candidate/notifications');const response=await inbox;expect(response.status()).toBe(200);expect((await response.json()).items.some((item:{id:string})=>item.id===evidence.ids.candidate)).toBe(true);
        await expect(page.locator('#notification-'+evidence.ids.candidate)).toContainText(evidence.marker);
      }else{
        await page.goto('/recruiter/dashboard');const inbox=page.waitForResponse(result=>new URL(result.url()).pathname==='/api/bff/notifications'&&result.request().method()==='GET');
        await page.locator('.notification-wrap').getByRole('button',{name:'Thông báo',exact:true}).click();const response=await inbox;expect(response.status()).toBe(200);expect((await response.json()).items.some((item:{id:string})=>item.id===evidence.ids.recruiter)).toBe(true);
        await expect(page.locator('.notification-wrap').getByRole('region',{name:'Thông báo',exact:true})).toContainText(evidence.marker);
      }
    }finally{
      const csrf=await context.request.get('/api/bff/auth/csrf');if(csrf.ok())await context.request.post('/api/bff/auth/logout',{headers:{Origin:'http://localhost:3100','X-CSRF-Token':(await csrf.json()).csrfToken}});await context.close();
    }
  }
});

