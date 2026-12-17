import { afterEach, describe, expect, it, vi } from 'vitest';
import { csrfTokenFor } from '@/server/bff/auth/cookies';
import { handleAdminCompanyVerification } from '@/server/bff/admin/company-verification-service';

const baseUrl = 'http://company.test/api/v1';
const companyId = '10000000-0000-4000-8000-000000000003';
const documentId = '10000000-0000-4000-8000-000000000004';
const ownerId = '10000000-0000-4000-8000-000000000005';
const token = 'admin-verification-token';
const record = { id: companyId, name: 'Công ty mẫu', verificationStatus: 'PENDING', createdAt: '2026-11-24T00:00:00Z', taxCode: '0101234567', address: 'Hà Nội', industry: { id: 12, name: 'Công nghệ' } };
const file = { id: documentId, companyId, documentType: 'BUSINESS_REGISTRATION', fileName: 'license.pdf', fileUrl: 'https://res.cloudinary.com/demo/raw/upload/license.pdf', fileSize: 1024, mimeType: 'application/pdf', status: 'PENDING', uploadedAt: '2026-11-24T00:00:00Z' };
const profile = (role: string) => ({ success: true, data: { profile: { id: '10000000-0000-4000-8000-000000000001', email: 'admin@example.test', displayName: 'Admin', status: 'ACTIVE', roles: [role] } } });
function request(path = '', method = 'GET', body?: unknown, csrf = true) {
  return new Request(`http://localhost/api/bff/admin/companies${path}`, { method, headers: { cookie: `access_token=${token}`, ...(csrf ? { 'X-CSRF-Token': csrfTokenFor({ access: token }) } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
function network(role = 'ADMIN', tax: Record<string, unknown> = {}, taxCode = record.taxCode, owner?: () => Response) {
  let documentStatus = file.status, companyStatus = record.verificationStatus;
  const company = owner ? { ...record, ownerUserId: ownerId, contactEmail: 'contact@example.test' } : record;
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const path = String(url);
    if (path.endsWith('/auth/me')) return Response.json(profile(role));
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer ${token}`);
    if (owner && path.endsWith('/admin/users/' + ownerId)) return owner();
    if (path.endsWith('/admin/companies/' + companyId)) return Response.json({ data: { ...company, taxCode, verificationStatus: companyStatus } });
    if (path.includes('/admin/companies?page=')) return Response.json({ data: { content: [{ ...company, verificationStatus: companyStatus }], page: 0, size: 100, totalElements: 1, totalPages: 1 } });
    if (path.endsWith(`/admin/companies/${companyId}/documents`)) return Response.json({ data: [{ ...file, status: documentStatus }] });
    if (path.endsWith(`/tax-lookup/${taxCode}`)) return Response.json({ data: { taxCode, name: record.name, address: record.address, representative: null, foundedDate: null, isActive: true, ...tax } });
    if (path.endsWith(`/admin/documents/${documentId}/verification`)) { documentStatus = JSON.parse(String(init?.body)).status; return Response.json({ data: { ...file, status: documentStatus } }); }
    if (path.endsWith(`/admin/companies/${companyId}/verification`)) { companyStatus = JSON.parse(String(init?.body)).status; return Response.json({ data: { ...record, verificationStatus: companyStatus } }); }
    throw new Error(`Unexpected request: ${path}`);
  });
  return fetch;
}
afterEach(() => vi.restoreAllMocks());

describe('real company verification BFF', () => {
  it('links the owner without user requests on lists and resolves only account fields on detail', async () => {
    const owner = vi.fn(() => Response.json({ success: true, data: {
      id: ownerId, displayName: 'Owner', email: 'owner@example.test', address: 'private',
    } }));
    network('ADMIN', {}, record.taxCode, owner);
    const list = await handleAdminCompanyVerification(request(), baseUrl);
    expect((await list.json()).items[0].owner).toEqual({ id: ownerId });
    expect(owner).not.toHaveBeenCalled();
    const detail = await handleAdminCompanyVerification(request('/' + companyId), baseUrl);
    const result = await detail.json();
    expect(result.contactEmail).toBe('contact@example.test');
    expect(result.owner).toEqual({ id: ownerId, fullName: 'Owner', email: 'owner@example.test' });
    expect(owner).toHaveBeenCalledTimes(1);
  });

  it.each(['missing', 'wrong-id'])('keeps the owner ID when the account is %s', async scenario => {
    network('ADMIN', {}, record.taxCode, () => scenario === 'missing'
      ? new Response(null, { status: 404 })
      : Response.json({ success: true, data: { id: documentId, displayName: 'Other' } }));
    const detail = await handleAdminCompanyVerification(request('/' + companyId), baseUrl);
    expect(detail.status).toBe(200);
    expect((await detail.json()).owner).toEqual({ id: ownerId });
  });

  it('maps company list, documents and tax lookup without inventing missing fields', async () => {
    network();
    const list = await handleAdminCompanyVerification(request('?page=1&pageSize=100'), baseUrl);
    expect(list.status).toBe(200);
    expect((await list.json()).items[0]).toMatchObject({ id: companyId, verificationStatus: 'pending', taxCode: record.taxCode });
    const detail = await handleAdminCompanyVerification(request(`/${companyId}`), baseUrl);
    expect((await detail.json()).verificationDocuments[0]).toMatchObject({ id: documentId, status: 'pending' });
    const lookup = await handleAdminCompanyVerification(request(`/${companyId}/tax-lookup`), baseUrl);
    expect(await lookup.json()).toMatchObject({ taxCode: record.taxCode, isActive: true });
  });

  it('forwards search and status filters and uses the direct admin detail endpoint', async () => {
    const fetch = network();
    await handleAdminCompanyVerification(request('?q=0101234567&verificationStatus=pending'), baseUrl);
    const lookup = await handleAdminCompanyVerification(request('/' + companyId + '/tax-lookup'), baseUrl);
    expect(await lookup.json()).not.toHaveProperty('representative');
    const urls = fetch.mock.calls.map(([url]) => String(url));
    expect(urls).toContain(baseUrl + '/admin/companies?page=0&size=20&q=0101234567&status=ACTIVE&verificationStatus=PENDING');
    expect(urls).toContain(baseUrl + '/admin/companies/' + companyId);
    expect(urls.filter(url => url.includes('companies?'))).toHaveLength(1);
  });

  it.each([{ isActive: false }, { isActive: null }, { taxCode: '0109998888' }])('blocks an unconfirmed tax lookup %o', async tax => {
    const fetch = network('ADMIN', tax);
    await handleAdminCompanyVerification(request('/' + companyId + '/documents/' + documentId + '/verification', 'PATCH', { status: 'verified' }), baseUrl);
    const result = await handleAdminCompanyVerification(request('/' + companyId + '/verify', 'POST', { note: 'checked' }), baseUrl);
    expect(result.status).toBe(422);
    expect(fetch.mock.calls.some(([url]) => String(url).endsWith('/tax-lookup/' + record.taxCode))).toBe(true);
    expect(fetch.mock.calls.some(([url]) => String(url).endsWith('/companies/' + companyId + '/verification'))).toBe(false);
  });

  it('matches branch tax codes with and without a hyphen and refuses client overrides', async () => {
    const lookup = '/' + companyId + '/tax-lookup';
    const fetch = network('ADMIN', { taxCode: '0101234567001' }, '0101234567-001');
    expect((await handleAdminCompanyVerification(request(lookup), baseUrl)).status).toBe(200);
    expect((await handleAdminCompanyVerification(request(lookup + '?taxCode=0109998888'), baseUrl)).status).toBe(422);
    expect(fetch.mock.calls.filter(([url]) => String(url).includes('/tax-lookup/'))).toHaveLength(1);
  });

  it('rejects synthetic provider data even with an active status', async () => {
    const fetch = network('ADMIN', { name: 'CÔNG TY TNHH PHÁT TRIỂN CÔNG NGHỆ VÀ TRUYỀN THÔNG ' + record.taxCode });
    await handleAdminCompanyVerification(request(`/${companyId}/documents/${documentId}/verification`, 'PATCH', { status: 'verified' }), baseUrl);
    const result = await handleAdminCompanyVerification(request(`/${companyId}/verify`, 'POST', { taxCode: record.taxCode }), baseUrl);
    expect(result.status).toBe(503);
    expect(fetch.mock.calls.some(([url]) => String(url).endsWith(`/companies/${companyId}/verification`))).toBe(false);
  });

  it('does not approve a changed tax code or overwrite an already reviewed file', async () => {
    const fetch = network();
    const review = (status: string) => request(`/${companyId}/documents/${documentId}/verification`, 'PATCH', { status, rejectionReason: 'Cần kiểm tra' });
    expect((await handleAdminCompanyVerification(review('verified'), baseUrl)).status).toBe(200);
    expect((await handleAdminCompanyVerification(review('rejected'), baseUrl)).status).toBe(409);
    const changed = await handleAdminCompanyVerification(request(`/${companyId}/verify`, 'POST', { taxCode: '0109998888' }), baseUrl);
    expect(changed.status).toBe(422);
    const writes = fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH');
    expect(writes).toHaveLength(1);
    expect(JSON.parse(String(writes[0][1]?.body))).toEqual({ status: 'VERIFIED' });
  });

  it('can reject a pending company without valid tax data or invented notes', async () => {
    const fetch = network('ADMIN', {}, 'invalid');
    const result = await handleAdminCompanyVerification(request(`/${companyId}/reject`, 'POST', {}), baseUrl);
    expect(await result.json()).toMatchObject({ verificationStatus: 'rejected' });
    expect(fetch.mock.calls.some(([url]) => String(url).includes('/tax-lookup/'))).toBe(false);
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'REJECTED' });
  });

  it('reviews a document before allowing company verification', async () => {
    const fetch = network();
    expect((await handleAdminCompanyVerification(request(`/${companyId}/verify`, 'POST', { note: 'checked' }), baseUrl)).status).toBe(422);
    const reviewed = await handleAdminCompanyVerification(request(`/${companyId}/documents/${documentId}/verification`, 'PATCH', { status: 'verified' }), baseUrl);
    expect(reviewed.status).toBe(200);
    expect((await reviewed.json()).verificationDocuments[0].status).toBe('verified');
    const verified = await handleAdminCompanyVerification(request(`/${companyId}/verify`, 'POST', { note: 'checked' }), baseUrl);
    expect((await verified.json()).verificationStatus).toBe('verified');
    expect(fetch.mock.calls.some(([url, init]) => String(url).endsWith('/verification') && init?.method === 'PATCH')).toBe(true);
  });

  it('enforces admin role and CSRF before backend writes', async () => {
    const fetch = network('RECRUITER');
    expect((await handleAdminCompanyVerification(request(), baseUrl)).status).toBe(403);
    expect((await handleAdminCompanyVerification(request(`/${companyId}/verify`, 'POST', {}, false), baseUrl)).status).toBe(403);
    expect(fetch.mock.calls.filter(([url]) => String(url).includes('company.test'))).toHaveLength(0);
  });

  it('requires a reason when rejecting a document', async () => {
    const fetch = network();
    const missing = await handleAdminCompanyVerification(request(`/${companyId}/documents/${documentId}/verification`, 'PATCH', { status: 'rejected' }), baseUrl);
    expect(missing.status).toBe(422);
    expect(fetch.mock.calls.some(([url]) => String(url).endsWith(`/admin/documents/${documentId}/verification`))).toBe(false);
    const rejected = await handleAdminCompanyVerification(request(`/${companyId}/documents/${documentId}/verification`, 'PATCH', { status: 'rejected', rejectionReason: 'Mã số thuế trên tài liệu không khớp.' }), baseUrl);
    expect(rejected.status).toBe(200);
    expect((await rejected.json()).verificationDocuments[0].status).toBe('rejected');
  });
});
