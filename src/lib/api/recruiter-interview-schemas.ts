import { z } from 'zod';

export const INTERVIEW_TIMEZONE = 'Asia/Ho_Chi_Minh';
const timestamp = z.iso.datetime({ offset: true });
const version = z.number().int().nonnegative();
const text = (max: number) => z.string().trim().max(max);
const optionalText = z.string().nullish().transform(value => value ?? undefined);
export const interviewTimezoneSchema = z.string().refine(value => {
    try { new Intl.DateTimeFormat('vi', { timeZone: value }); return true; } catch { return false; }
}, 'Múi giờ không hợp lệ.');
export const interviewMeetingSchema = z.url().max(2000).refine(value => {
    try {
        const url = new URL(value);
        return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
}, 'Nhập đường dẫn cuộc họp HTTP hoặc HTTPS hợp lệ.');
const fields = {
    round: text(200).optional(), startTime: timestamp, endTime: timestamp,
    timezone: interviewTimezoneSchema.default(INTERVIEW_TIMEZONE), mode: z.enum(['online', 'offline']),
    location: text(1000).optional(), meetingUrl: interviewMeetingSchema.optional(),
    interviewers: z.array(text(200).min(1)).max(30).optional(), message: text(3000).optional(),
};
export const recruiterInterviewCreateSchema = z.object({ applicationId: z.uuid(), ...fields, sendInvitation: z.boolean().default(true) }).strict().superRefine((value, ctx) => {
    if (Date.parse(value.endTime) <= Date.parse(value.startTime)) ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'Giờ kết thúc phải sau giờ bắt đầu.' });
    if (value.mode === 'online' && !value.meetingUrl) ctx.addIssue({ code: 'custom', path: ['meetingUrl'], message: 'Nhập liên kết cuộc họp.' });
    if (value.mode === 'offline' && !value.location) ctx.addIssue({ code: 'custom', path: ['location'], message: 'Nhập địa điểm phỏng vấn.' });
});
export const recruiterInterviewUpdateSchema = z.object({ ...fields }).partial().extend({ version }).strict().superRefine((value, ctx) => {
    if (value.startTime && value.endTime && Date.parse(value.endTime) <= Date.parse(value.startTime)) ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'Giờ kết thúc phải sau giờ bắt đầu.' });
});
export const recruiterInterviewVersionSchema = z.object({ version }).strict();
export const recruiterInterviewCancelSchema = recruiterInterviewVersionSchema.extend({ reason: text(500).min(1, 'Nhập lý do hủy lịch.') });
export const recruiterInterviewResultSchema = recruiterInterviewVersionSchema.extend({ result: z.enum(['passed', 'failed', 'need_more']), note: text(2000).optional() });
export const recruiterInterviewQuerySchema = z.object({
    applicationId: z.uuid().optional(), jobId: z.uuid().optional(), status: z.enum(['scheduled', 'completed', 'cancelled']).optional(),
    invitationStatus: z.enum(['draft', 'pending', 'accepted', 'declined']).optional(),
    from: z.iso.date().optional(), to: z.iso.date().optional(), timezone: interviewTimezoneSchema.default(INTERVIEW_TIMEZONE),
    page: z.coerce.number().int().min(1).max(10000).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).strict().refine(value => !value.from || !value.to || value.from <= value.to, { message: 'Khoảng ngày không hợp lệ.', path: ['to'] });
export const recruiterInterviewSchema = z.object({
    id: z.uuid(), applicationId: z.uuid(), jobId: z.uuid().nullish().transform(value => value ?? undefined), jobTitle: optionalText,
    company: z.object({ id: z.uuid(), name: z.string() }).nullish().transform(value => value ?? undefined),
    candidate: z.object({ id: z.uuid(), fullName: z.string() }).nullish().transform(value => value ?? undefined),
    round: optionalText, startTime: timestamp, endTime: timestamp, timezone: interviewTimezoneSchema,
    mode: z.enum(['online', 'offline']), location: optionalText, meetingUrl: optionalText,
    interviewers: z.array(z.string()).nullish().transform(value => value ?? undefined), message: optionalText,
    invitationStatus: z.enum(['draft', 'pending', 'accepted', 'declined']), invitationRevision: version,
    status: z.enum(['scheduled', 'completed', 'cancelled']), result: z.enum(['passed', 'failed', 'need_more']).nullish().transform(value => value ?? undefined),
    resultNote: optionalText, declineReason: optionalText, cancelReason: optionalText, version,
    createdAt: timestamp.nullish().transform(value => value ?? undefined), updatedAt: timestamp.nullish().transform(value => value ?? undefined),
});
export const recruiterInterviewPageSchema = z.object({ items: z.array(recruiterInterviewSchema), meta: z.object({ page: z.number().int().positive(), pageSize: z.number().int().positive(), totalItems: version, totalPages: version }) });
export const recruiterInterviewHistorySchema = z.object({ items: z.array(z.object({
    id: z.uuid(), interviewId: z.uuid(), actorId: z.uuid(), action: z.string(), createdAt: timestamp,
    before: recruiterInterviewSchema.nullish().transform(value => value ?? undefined), after: recruiterInterviewSchema.nullish().transform(value => value ?? undefined),
})) });
