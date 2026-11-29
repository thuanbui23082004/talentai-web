import { afterEach, expect, test, vi } from 'vitest';
import { handleAdminCatalogService } from '@/server/bff/admin/catalog-service';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
const base = 'http://gateway.test/api/v1';
const token = 'catalog-test';
function request(path: string, method = 'GET', body?: unknown) { return new Request(`http://localhost/api/bff/admin/catalog/${path}`, { method, headers: { cookie: `access_token=${token}`, 'X-CSRF-Token': csrfTokenFor({ access: token }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); }
function network(respond: (url: string, init?: RequestInit) => Response, role = 'ADMIN') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (String(url).endsWith('/auth/me')) return Response.json({ success: true, data: { profile: { id: '10000000-0000-4000-8000-000000000001', email: 'admin@example.test', displayName: 'Admin', status: 'ACTIVE', roles: [role] } } });
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer ${token}`);
    return respond(String(url), init);
  });
}
afterEach(() => vi.restoreAllMocks());

test('maps industry IDs, descriptions and company usage with filtered pagination', async () => {
  network(url => { expect(url).toBe(base + '/admin/industries'); return Response.json({ data: [{ id: 12, name: 'Công nghệ', description: 'Phần mềm', companyCount: 3 }, { id: 13, name: 'Y tế', companyCount: 0 }] }); });
  const result = await handleAdminCatalogService(request('industries?q=Công&page=1&pageSize=1'), base);
  expect(await result.json()).toMatchObject({ items: [{ id: '12', description: 'Phần mềm', usageCount: 3 }], meta: { page: 1, pageSize: 1, totalItems: 1, totalPages: 1 } });
});
test('maps skill pages and only sends the persisted skill name', async () => {
  const fetch = network((url, init) => init?.method === 'POST' ? Response.json({ data: { skillId: 7, skillName: 'Kỹ năng mới' } }, { status: 201 }) : Response.json({ data: { items: [{ skillId: 7, skillName: 'Java' }], page: 1, size: 10, totalElements: 11, totalPages: 2 } }));
  const list = await handleAdminCatalogService(request('skills?page=2&pageSize=10&q=Java'), base);
  expect(await list.json()).toMatchObject({ items: [{ id: '7', name: 'Java' }], meta: { page: 2, pageSize: 10, totalItems: 11 } });
  expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('skills?q=Java&page=1&size=10');
  const created = await handleAdminCatalogService(request('skills', 'POST', { name: 'Kỹ năng mới', isActive: true }), base);
  expect(created.status).toBe(201);
  expect(JSON.parse(String(fetch.mock.calls.at(-1)?.[1]?.body))).toEqual({ skillName: 'Kỹ năng mới' });
});
test('refuses silently dropped fields, unsafe IDs and location mutations', async () => {
  const fetch = network(() => { throw new Error('Should not write'); });
  for (const body of [{ name: 'X', isActive: false }, { name: 'X', isActive: true, aliases: ['alias'] }, { name: 'X', isActive: true, industryId: '12' }])
    expect((await handleAdminCatalogService(request('skills', 'POST', body), base)).status).toBe(422);
  expect((await handleAdminCatalogService(request('industries/9007199254740993', 'DELETE'), base)).status).toBe(422);
  expect((await handleAdminCatalogService(request('locations', 'POST', { name: 'X', isActive: true }), base)).status).toBe(503);
  expect(fetch.mock.calls.every(([url]) => String(url).endsWith('/auth/me'))).toBe(true);
});
test('maps backend conflict and strips private upstream errors', async () => {
  network(() => Response.json({ message: 'SQL secret' }, { status: 409 }));
  const result = await handleAdminCatalogService(request('industries/12', 'DELETE'), base);
  expect(result.status).toBe(409); expect(await result.text()).not.toContain('SQL');
});
test('denies regular users and missing CSRF without business requests', async () => {
  const fetch = network(() => { throw new Error('Should not reach business API'); }, 'CANDIDATE');
  expect((await handleAdminCatalogService(request('skills'), base)).status).toBe(403);
  expect((await handleAdminCatalogService(new Request('http://localhost/api/bff/admin/catalog/industries', { method: 'POST' }), base)).status).toBe(403);
  expect(fetch.mock.calls).toHaveLength(1);
});
