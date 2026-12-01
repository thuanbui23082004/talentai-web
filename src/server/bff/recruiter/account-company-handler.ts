import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { accountPatchSchema, imageFileSchema } from '@/features/account';
import { companyInputSchema, logoFileSchema, companyImageFileSchema, verificationFilesSchema } from '@/features/company';
import { getCatalogItems } from '@/server/bff/catalog-store';
import { getMockCompanies, getRecruiterMockStore, type RecruiterContext } from '@/server/bff/recruiter/mock-store';
import type { components } from '@/lib/api/generated/schema';
import { getVerificationFiles } from '@/server/bff/company-verification-store';
import { getMockAccounts } from './account-store';
export { getMockAccounts } from './account-store';

type Media = { ownerId: string; ownerRole?: 'candidate' | 'recruiter'; bytes: Uint8Array; type: string };
const shared = globalThis as typeof globalThis & { talentaiMedia?: Map<string, Media> };
export function getMockMedia() { return shared.talentaiMedia ??= new Map<string, Media>(); }
const problem = (status: number, code: string) => NextResponse.json({ error: { code, message: code } }, { status });
const response = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
function syncCompany(company: components['schemas']['Company']) {
  for (const job of getRecruiterMockStore().jobs) if (job.company.id === company.id) job.company = { ...job.company, name: company.name, logoUrl: company.logoUrl };
  for (const { user } of getMockAccounts().values()) if (user.companyId === company.id) user.companyVerificationStatus = company.verificationStatus;
}
function deleteMedia(url?: string) { if (url?.startsWith('/api/mock-media/')) getMockMedia().delete(url.split('/').at(-1) ?? ''); }
async function validSignature(file: File) {
  const bytes = Buffer.from(await file.slice(0, 512).arrayBuffer());
  if (file.type === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (file.type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (file.type === 'image/webp') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (file.type === 'application/pdf') return bytes.toString('ascii', 0, 5) === '%PDF-';
  if (file.type === 'image/svg+xml') return /<svg[\s>]/i.test(bytes.toString('utf8'));
  return false;
}
export async function handleAccountCompany(request: NextRequest, path: string, session: RecruiterContext) {
  if (!['me', 'me/avatar', 'recruiter/company', 'recruiter/company/logo', 'recruiter/company/cover', 'recruiter/company/verification-documents'].includes(path)) return;
  if (!session.userId) return problem(401, 'UNAUTHENTICATED');
  const id = session.userId;
  const account = getMockAccounts().get(id);
  if (!account) return problem(401, 'UNAUTHENTICATED');
  if (account.user.status === 'locked') return problem(423, 'ACCOUNT_LOCKED');
  const companies = getMockCompanies();
  const company = session.companyId ? companies.get(session.companyId) : undefined;
  const ownedUser = { ...account.user, companyId: session.companyId, companyVerificationStatus: company?.verificationStatus };
  if (path === 'me' && request.method === 'GET') return response(ownedUser);
  if (path === 'me' && request.method === 'PATCH') {
    const parsed = accountPatchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return problem(422, 'VALIDATION_FAILED');
    Object.assign(account.user, parsed.data);
    account.overrides = { ...account.overrides, ...parsed.data };
    return response({ ...ownedUser, ...parsed.data });
  }

  if (path === 'recruiter/company') {
    if (request.method === 'GET') return company ? response(company) : problem(404, 'NOT_FOUND');
    if (request.method !== 'POST' && request.method !== 'PUT') return problem(405, 'BAD_REQUEST');
    if (request.method === 'POST' && company) return problem(409, 'CONFLICT');
    if (request.method === 'PUT' && !company) return problem(404, 'NOT_FOUND');
    const parsed = companyInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success || !parsed.data.industryIds.every(industry => getCatalogItems('industries').some(item => item.id === industry && (item.isActive || company?.industries?.some(existing => existing.id === industry))))) return problem(422, 'VALIDATION_FAILED');
    const { industryIds, ...fields } = parsed.data;
    const now = new Date().toISOString();
    const updated: components['schemas']['Company'] = { ...(company ?? { id: randomUUID(), verificationStatus: 'unverified', createdAt: now }), ...fields, website: fields.website, companySize: fields.companySize, foundedYear: fields.foundedYear, industries: getCatalogItems('industries').filter(item => industryIds.includes(item.id)).map(item => ({ id: item.id, name: item.name })), updatedAt: now };
    companies.set(updated.id, updated); session.companyId = updated.id; account.user.companyId = updated.id;
    syncCompany(updated);
    return response(updated, company ? 200 : 201);
  }
  if (path.startsWith('recruiter/company/') && !company) return problem(404, 'NOT_FOUND');
  if (request.method === 'DELETE' && (path === 'me/avatar' || path === 'recruiter/company/logo')) {
    if (path === 'me/avatar') { deleteMedia(account.user.avatarUrl); delete account.user.avatarUrl; account.overrides = { ...account.overrides, avatarUrl: undefined }; }
    else if (company) { deleteMedia(company.logoUrl); delete company.logoUrl; syncCompany(company); }
    return new NextResponse(null, { status: 204 });
  }
  if (request.method === 'PUT' && (path === 'me/avatar' || path === 'recruiter/company/logo' || path === 'recruiter/company/cover')) {
    const data = await request.formData().catch(() => null);
    const parsed = (path === 'me/avatar' ? imageFileSchema : path.endsWith('/cover') ? companyImageFileSchema : logoFileSchema).safeParse(data?.get('file'));
    if (!parsed.success) {
      const file = data?.get('file');
      const oversized = parsed.error.issues.some(issue => issue.message === 'fileSize') || path.endsWith('/cover') && file instanceof File && file.size > 2 * 1024 * 1024;
      return problem(oversized ? 413 : 415, oversized ? 'PAYLOAD_TOO_LARGE' : 'UNSUPPORTED_MEDIA_TYPE');
    }
    if (!await validSignature(parsed.data)) return problem(415, 'UNSUPPORTED_MEDIA_TYPE');
    const mediaId = randomUUID();
    const url = `/api/mock-media/${mediaId}`;
    getMockMedia().set(mediaId, { ownerId: id, type: parsed.data.type, bytes: new Uint8Array(await parsed.data.arrayBuffer()) });
    if (path === 'me/avatar') { deleteMedia(account.user.avatarUrl); account.user.avatarUrl = url; account.overrides = { ...account.overrides, avatarUrl: url }; return response({ ...ownedUser, avatarUrl: url }); }
    if (company) { const key = path.endsWith('/cover') ? 'coverImageUrl' : 'logoUrl'; deleteMedia(company[key]); company[key] = url; syncCompany(company); return response(company); }
  }
  if (path === 'recruiter/company/verification-documents' && request.method === 'POST' && company) {
    if (company.verificationStatus === 'suspended') return problem(403, 'FORBIDDEN');
    const data = await request.formData().catch(() => null);
    const parsed = verificationFilesSchema.safeParse(data?.getAll('files'));
    if (!parsed.success) return problem(422, 'VALIDATION_FAILED');
    for (const file of parsed.data) if (!await validSignature(file)) return problem(422, 'VALIDATION_FAILED');
    const files = await Promise.all(parsed.data.map(async (file, index) => ({ id: randomUUID(), fileName: `document-${index + 1}${file.type === 'application/pdf' ? '.pdf' : '.image'}`, mimeType: file.type, sizeBytes: file.size, uploadedAt: new Date().toISOString(), bytes: new Uint8Array(await file.arrayBuffer()) })));
    company.verificationDocuments = [...(company.verificationDocuments ?? []), ...files.map(({ bytes, ...info }) => { getVerificationFiles().set(info.id, { companyId: company.id, type: info.mimeType, bytes }); return { ...info, documentType: 'BUSINESS_REGISTRATION', status: 'pending' as const }; })];
    if (company.verificationStatus === 'unverified' || company.verificationStatus === 'rejected') { company.verificationStatus = 'pending'; delete company.rejectionReason; delete company.verifiedAt; }
    syncCompany(company);
    return response(company);
  }
  return problem(405, 'BAD_REQUEST');
}
