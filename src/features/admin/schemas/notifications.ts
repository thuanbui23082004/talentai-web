import { z } from 'zod';
// Verified against Notification Service's domain enum; unknown values are errors.
export const backendNotificationTypes = ["application_submitted", "application_status_changed", "recruiter_new_application", "application_withdrawn", "interview_invited", "interview_updated", "interview_cancelled", "interview_response", "interview_result", "job_recommended", "job_moderated", "payment_completed", "payment_failed", "subscription_activated", "subscription_expiring", "subscription_expired", "auth_otp_requested", "password_changed", "account_locked", "company_verification", "report_update", "system"] as const;
export const backendNotificationTypeSchema = z.enum(backendNotificationTypes);
export const adminNotificationInputSchema = z.object({
  recipientId: z.uuid(), type: backendNotificationTypeSchema,
  channel: z.literal('in_app'), title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(10000),
}).strict();
export const adminNotificationReceiptSchema = z.object({
  id: z.string().min(1), recipientId: z.uuid(), type: backendNotificationTypeSchema, createdAt: z.iso.datetime({ offset: true }),
  outcome: z.literal('accepted'), persistence: z.literal('unverified'), delivery: z.literal('unverified'),
});
export type AdminNotificationInput = z.infer<typeof adminNotificationInputSchema>;
