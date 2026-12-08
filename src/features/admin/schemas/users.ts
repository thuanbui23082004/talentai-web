import { z } from 'zod';
import type { components } from '@/lib/api/generated/schema';
export const managedUserSchema = z.object({
  id: z.uuid(), email: z.email(), fullName: z.string(), role: z.enum(['candidate', 'recruiter', 'admin']), status: z.enum(['active', 'locked', 'deleted']), createdAt: z.iso.datetime(),
  roles: z.array(z.enum(['candidate', 'recruiter', 'admin'])).optional(), canUnlock: z.boolean().optional(), phone: z.string().optional(), address: z.string().optional(), lastLoginAt: z.iso.datetime().optional(), lockReason: z.string().optional(), lockedUntil: z.iso.datetime().optional(), violationCount: z.number().int().nonnegative().optional(),
  stats: z.object({ cvCount: z.number().optional(), applicationCount: z.number().optional(), jobCount: z.number().optional() }).optional(),
  violations: z.array(z.object({ id: z.uuid(), type: z.string(), reason: z.string().optional(), createdAt: z.iso.datetime() })).optional(),
});
export const userPageSchema = z.object({ items: z.array(managedUserSchema), meta: z.object({ page: z.number().int().positive(), pageSize: z.number().int().positive(), totalItems: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }) });
export const reasonSchema = z.object({ reason: z.string().trim().min(1, 'reasonRequired').max(1000, 'reasonLength') });
export type ManagedUser = z.infer<typeof managedUserSchema>;

export const moderationInputSchema = reasonSchema.extend({ reason: reasonSchema.shape.reason.min(5, 'reasonRequired').max(500, 'reasonLength') });

export const deleteUserInputSchema = moderationInputSchema.strict() satisfies z.ZodType<components['schemas']['AdminDeleteUserRequest']>;
export const adminDeleteUserRequestSchema = deleteUserInputSchema.extend({ userId: z.uuid() }).strict();

export const userRolesInputSchema = z.object({ roles: z.array(z.enum(['candidate', 'recruiter', 'admin'])).min(1, 'Chọn ít nhất một vai trò.').max(3).refine(value => new Set(value).size === value.length, 'Vai trò không được trùng.'), reason: z.string().trim().min(5, 'Nhập lý do từ 5 đến 500 ký tự.').max(500, 'Lý do tối đa 500 ký tự.') }).strict() satisfies z.ZodType<components['schemas']['UpdateRoleRequest']>;
