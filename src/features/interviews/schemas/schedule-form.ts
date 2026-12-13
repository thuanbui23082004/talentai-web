import { z } from 'zod';
import { interviewMeetingSchema, interviewTimezoneSchema } from '@/lib/api/recruiter-interview-schemas';
import { localInputToISO } from '../scheduling';
export const scheduleFormSchema = z.object({
    jobId: z.uuid('Chọn vị trí tuyển dụng.'), applicationId: z.uuid('Chọn ứng viên.'),
    round: z.string().trim().min(1, 'Nhập tên vòng phỏng vấn.').max(200, 'Tối đa 200 ký tự.'),
    start: z.string().min(1, 'Chọn ngày giờ bắt đầu.'), end: z.string().min(1, 'Chọn ngày giờ kết thúc.'),
    timezone: interviewTimezoneSchema, mode: z.enum(['online', 'offline']),
    meetingUrl: z.string(), location: z.string().trim().max(1000, 'Tối đa 1.000 ký tự.'),
    message: z.string().trim().max(3000, 'Tối đa 3.000 ký tự.'),
    interviewers: z.array(z.string().trim().min(1).max(200, 'Tên người phỏng vấn tối đa 200 ký tự.')).max(30, 'Tối đa 30 người phỏng vấn.'),
}).superRefine((value, ctx) => {
    try {
        if (localInputToISO(value.end, value.timezone) <= localInputToISO(value.start, value.timezone)) ctx.addIssue({ code: 'custom', path: ['end'], message: 'Giờ kết thúc phải sau giờ bắt đầu.' });
    } catch { ctx.addIssue({ code: 'custom', path: ['start'], message: 'Ngày giờ hoặc múi giờ không hợp lệ.' }); }
    if (value.mode === 'online' && !interviewMeetingSchema.safeParse(value.meetingUrl).success) ctx.addIssue({ code: 'custom', path: ['meetingUrl'], message: 'Nhập liên kết cuộc họp HTTP hoặc HTTPS hợp lệ.' });
    if (value.mode === 'offline' && !value.location) ctx.addIssue({ code: 'custom', path: ['location'], message: 'Nhập địa điểm phỏng vấn.' });
});
export type ScheduleForm = z.infer<typeof scheduleFormSchema>;
