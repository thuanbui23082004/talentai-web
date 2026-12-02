import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('Admin demos real Company location create, update, usage protection and delete without changing Jobs geography',async({page},info)=>{
  test.setTimeout(180_000);
  const privateFile=process.env.TALENTAI_ADMIN_ENV_FILE,fixtureFile=process.env.TALENTAI_ADMIN_FIXTURE_FILE;
  test.skip(!privateFile||!fixtureFile,'Requires isolated local fixtures and private local credentials.');
  expect(process.env.TALENTAI_FRONTEND_URL).toBe('http://localhost:3100');
  expect(JSON.parse(readFileSync(fixtureFile!,'utf8')).isolatedOnly).toBe(true);
  const values=Object.fromEntries(readFileSync(privateFile!,'utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#')&&line.includes('=')).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
  const login=await page.request.post('/api/bff/auth/login',{headers:{Origin:'http://localhost:3100'},data:{email:values.ADMIN_DEV_EMAIL,password:values.ADMIN_DEV_PASSWORD,role:'admin'}});
  if(login.status()!==200)throw new Error('Private local login failed; credentials withheld.');
  const name='DEMO-BROWSER-LOCATION-'+Date.now();let id:string|undefined;
  try {
    await page.goto('/admin/catalog');await page.getByRole('button',{name:'Địa điểm',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Địa giới hành chính dùng cho tin tuyển dụng'})).toBeVisible();
    await expect(page.getByRole('button',{name:'Thêm danh mục',exact:true})).toBeEnabled();
    await page.getByRole('button',{name:'Thêm danh mục',exact:true}).click();
    const create=page.getByRole('form',{name:'Thêm danh mục',exact:true});
    await create.getByLabel('Tên danh mục',{exact:true}).fill(name);await create.locator('#catalog-location-region').fill('Vùng demo');
    const created=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/bff/admin/catalog/locations'&&r.request().method()==='POST');
    await create.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();const response=await created;expect(response.status()).toBe(201);id=(await response.json()).id;
    const search=page.getByRole('searchbox',{name:'Tìm kiếm',exact:true});await search.fill(name);
    const row=page.getByRole('row').filter({hasText:name});await expect(row).toContainText('Vùng demo');
    await page.reload();await page.getByRole('button',{name:'Địa điểm',exact:true}).click();await search.fill(name);await expect(row).toContainText('Vùng demo');
    await row.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();const edit=page.getByRole('form',{name:'Chỉnh sửa',exact:true});
    await edit.locator('#catalog-location-region').fill('Vùng đã sửa');
    const updated=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/bff/admin/catalog/locations/'+id&&r.request().method()==='PUT');
    await edit.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();expect((await updated).status()).toBe(200);await expect(row).toContainText('Vùng đã sửa');
    await row.getByRole('button',{name:'Xem chi tiết',exact:true}).click();const detail=page.getByRole('region',{name:'Chi tiết danh mục',exact:true});
    await expect(detail).toContainText('Vùng đã sửa');await expect(detail).toContainText('Lượt sử dụng');await detail.getByRole('button',{name:'Đóng chi tiết'}).click();
    await page.screenshot({path:info.outputPath('admin-location-demo.png'),fullPage:true});
    await page.setViewportSize({width:375,height:900});await expect(row).toContainText(name);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('admin-location-mobile.png'),fullPage:true});await page.setViewportSize({width:1280,height:900});
    await row.getByRole('button',{name:'Xóa',exact:true}).click();const dialog=page.getByRole('region',{name:'Xóa',exact:true});
    await expect(dialog).toContainText('Chưa có doanh nghiệp sử dụng');await expect(dialog.getByRole('button',{name:'Xóa',exact:true})).toBeEnabled();
    const deleted=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/bff/admin/catalog/locations/'+id&&r.request().method()==='DELETE');await dialog.getByRole('button',{name:'Xóa',exact:true}).click();expect((await deleted).status()).toBe(204);await expect(row).toHaveCount(0);id=undefined;
    await search.fill('Cần Thơ');const linked=page.getByRole('row').filter({has:page.getByText('Cần Thơ',{exact:true})});await linked.getByRole('button',{name:'Xóa',exact:true}).click();
    await expect(dialog).toContainText('doanh nghiệp đang sử dụng');await expect(dialog.getByRole('button',{name:'Xóa',exact:true})).toBeDisabled();await dialog.getByRole('button',{name:'Hủy',exact:true}).click();
  } finally {
    const csrf=await page.request.get('/api/bff/auth/csrf');if(csrf.ok()){
      const headers={Origin:'http://localhost:3100','X-CSRF-Token':(await csrf.json()).csrfToken};
      if(id){const response=await page.request.get('/api/bff/admin/catalog/locations/'+id);if(response.ok()&&(await response.json()).name===name)await page.request.delete('/api/bff/admin/catalog/locations/'+id,{headers});}
      await page.request.post('/api/bff/auth/logout',{headers,data:{}});
    }
  }
});
