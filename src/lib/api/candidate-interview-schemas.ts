import { z } from 'zod';
import { recruiterInterviewQuerySchema, recruiterInterviewSchema } from './recruiter-interview-schemas';

// Allow only the public candidate DTO, including when the recruiter DTO grows later.
export const candidateInterviewSchema = recruiterInterviewSchema.pick({ id: true, applicationId: true, jobId: true, jobTitle: true, company: true, candidate: true, round: true, startTime: true, endTime: true, timezone: true, mode: true, location: true, meetingUrl: true, interviewers: true, message: true, invitationStatus: true, invitationRevision: true, status: true, declineReason: true, cancelReason: true, result: true, createdAt: true, updatedAt: true, version: true });
export const candidateInterviewQuerySchema = recruiterInterviewQuerySchema;
export const candidateInterviewPageSchema = z.object({ items: z.array(candidateInterviewSchema), meta: z.object({ page: z.number().int().positive(), pageSize: z.number().int().positive(), totalItems: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }) });
export const candidateInterviewResponseSchema = z.object({
    version: z.number().int().nonnegative(), invitationRevision: z.number().int().positive(),
    response: z.enum(['accepted', 'declined']), reason: z.string().trim().max(500).optional(),
}).strict();
