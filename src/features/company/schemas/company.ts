import { z } from 'zod';
export const companySizes = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'] as const;
export const companyInputSchema = z.object({
  name: z.string().trim().min(2, 'companyName').max(200, 'companyName'), industryIds: z.array(z.string().regex(/^(?:[1-9]\d*|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i, 'industry')).min(1, 'industry'), city: z.string().trim().min(1, 'required'),
  address: z.string().trim().max(255, 'addressLength').optional(), contactPhone: z.string().optional(), contactEmail: z.email('email').optional(), taxCode: z.string().optional(), size: z.enum(companySizes).optional(),
  logoUrl: z.url().optional(), coverImageUrl: z.url().optional(), companySize: z.number().int().positive().optional(),
  website: z.url('website').max(2048).refine(value => /^https?:\/\//i.test(value), 'website').optional(), description: z.string().max(5000, 'descriptionLength').optional(), foundedYear: z.number().int().min(1).max(9999).optional(),
}).strict();
export const companySchema = z.object({
  id: z.uuid(), name: z.string(), logoUrl: z.string().optional(), website: z.string().optional(), description: z.string().optional(),
  industries: z.array(z.object({ id: z.string(), name: z.string() })).optional(), city: z.string().optional(), address: z.string().optional(), size: z.enum(companySizes).optional(),
  coverImageUrl: z.string().optional(), companySize: z.number().int().positive().optional(),
  contactEmail: z.string().optional(), contactPhone: z.string().optional(), taxCode: z.string().optional(), foundedYear: z.number().int().optional(),
  verificationStatus: z.enum(['unverified', 'pending', 'verified', 'rejected', 'suspended']),
  verificationDocuments: z.array(z.object({ id: z.uuid().optional(), fileName: z.string(), mimeType: z.string(), sizeBytes: z.number().int().nonnegative(), documentType: z.string().optional(), status: z.enum(['pending', 'verified', 'rejected']).optional(), rejectionReason: z.string().optional(), uploadedAt: z.iso.datetime().optional() })).optional(),
  rejectionReason: z.string().optional(), verifiedAt: z.iso.datetime().optional(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime().optional(),
});
export type Company = z.infer<typeof companySchema>;
export type CompanyInput = z.infer<typeof companyInputSchema>;
export const companyMainFormSchema = companyInputSchema.pick({ name: true, city: true, address: true, contactPhone: true }).extend({
  taxCode: z.string().trim().min(1, 'taxCodeRequired'),
  industryId: z.string().regex(/^(?:[1-9]\d*|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i, 'industry'),
  companySize: z.string().trim().refine(value => !value || /^\d+$/.test(value) && Number(value) > 0 && Number(value) <= 2147483647, 'companySize'),
});
export const companyIntroFormSchema = z.object({ description: z.string().trim().min(1, 'descriptionRequired').max(5000, 'descriptionLength'), website: z.string().trim().refine(value => !value || /^https?:\/\//i.test(value) && z.url().safeParse(value).success, 'website').refine(value => value.length <= 2048, 'website') });
export const companyProfileSchema = companyMainFormSchema.extend(companyIntroFormSchema.shape);
export type CompanyProfileInput = z.infer<typeof companyProfileSchema>;

export function companyProfileDefaults(company: Company | null): CompanyProfileInput {
  return { name: company?.name ?? '', taxCode: company?.taxCode ?? '', industryId: company?.industries?.[0]?.id ?? '', companySize: company?.companySize?.toString() ?? '', city: company?.city ?? '', address: company?.address ?? '', contactPhone: company?.contactPhone ?? '', description: company?.description ?? '', website: company?.website ?? '' };
}

export function companyProfileToInput(company: Company | null, values: CompanyProfileInput): CompanyInput {
  const { industryId, companySize, website, ...fields } = companyProfileSchema.parse(values);
  return { ...(company ? companyToInput(company) : {}), ...fields, industryIds: [industryId], companySize: companySize ? Number(companySize) : undefined, website: website || undefined };
}

export function companyToInput(company: Company): CompanyInput {
  // Uploaded media is managed by separate endpoints; legacy size ranges are not headcounts.
  return { name: company.name, companySize: company.companySize, industryIds: company.industries?.map(item => item.id) ?? [], city: company.city ?? '', address: company.address, contactPhone: company.contactPhone, contactEmail: company.contactEmail, taxCode: company.taxCode, description: company.description, website: company.website || undefined, foundedYear: company.foundedYear };
}
export const logoFileSchema = z.instanceof(File).refine(file => file.size > 0, 'fileEmpty').refine(file => file.size <= 2 * 1024 * 1024, 'fileSize').refine(file => ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type), 'logoType');
export const verificationFilesSchema = z.array(z.instanceof(File).refine(file => file.size > 0, 'fileEmpty').refine(file => file.size <= 10 * 1024 * 1024, 'fileSize').refine(file => ['application/pdf', 'image/png', 'image/jpeg'].includes(file.type), 'documentType')).length(1, 'fileRequired');
