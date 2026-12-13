import { ApiError } from '@/lib/api';
import { INTERVIEW_TIMEZONE } from '@/lib/api/recruiter-interview-schemas';
import { localDay } from './scheduling';
import type { CandidateInterview, CandidateInterviewQuery } from './types';

export const candidateStatusLabels = { all: 'Tất cả trạng thái', pending: 'Chờ phản hồi', accepted: 'Đã xác nhận', declined: 'Đã từ chối', completed: 'Đã hoàn thành', cancelled: 'Đã hủy' };
export function canRespondToInterview(item: CandidateInterview, now = Date.now()) { return item.status === 'scheduled' && item.invitationStatus === 'pending' && item.invitationRevision > 0 && Date.parse(item.endTime) > now; }
export function candidateInterviewMatches(item: CandidateInterview, query: CandidateInterviewQuery) {
    const zone = query.timezone ?? INTERVIEW_TIMEZONE;
    return item.invitationStatus !== 'draft' && (!query.applicationId || item.applicationId === query.applicationId) && (!query.jobId || item.jobId === query.jobId) && (!query.status || item.status === query.status) && (!query.invitationStatus || item.invitationStatus === query.invitationStatus) && (!query.from || localDay(new Date(Date.parse(item.endTime) - 1).toISOString(), zone) >= query.from) && (!query.to || localDay(item.startTime, zone) <= query.to);
}
export function candidateInterviewError(error: unknown) {
    if (!(error instanceof ApiError)) return 'Không thể tải hoặc cập nhật lịch phỏng vấn. Vui lòng thử lại.';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.status === 403) return 'Bạn không có quyền xem hoặc phản hồi lời mời này.';
    if (error.status === 404) return 'Không tìm thấy lời mời phỏng vấn hoặc lời mời chưa được gửi đến bạn.';
    if (['STALE_VERSION', 'STALE_INVITATION'].includes(error.code)) return 'Nhà tuyển dụng vừa cập nhật lịch. Hãy tải lịch mới nhất và kiểm tra trước khi phản hồi.';
    if (error.code === 'INTERVIEW_ALREADY_RESPONDED') return 'Lời mời này đã có phản hồi. Hãy tải lại để xem trạng thái mới nhất.';
    if (error.code === 'INTERVIEW_RESPONSE_CLOSED') return 'Lời mời không còn nhận phản hồi. Hãy tải lại lịch để xem thông tin mới nhất.';
    if (error.status === 409) return 'Lịch hoặc lời mời vừa thay đổi. Hãy tải lại và kiểm tra trước khi phản hồi.';
    if (error.status === 422) return 'Thông tin chưa hợp lệ. Hãy kiểm tra bộ lọc hoặc nội dung phản hồi.';
    if (error.status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.';
    return 'Dịch vụ phỏng vấn tạm gián đoạn. Vui lòng thử lại.';
}
const calendarPath = '/candidate/interviews';
export function candidateCalendarReturnPath(value?: string | null) {
    if (!value || !value.startsWith(calendarPath + '?')) return calendarPath;
    try { const url = new URL(value, 'https://talentai.invalid'); if (url.origin !== 'https://talentai.invalid' || url.pathname !== calendarPath) return calendarPath;
        const params = new URLSearchParams(); for (const key of ['date', 'view', 'filter', 'company', 'q', 'applicationId', 'from', 'to']) { const entry = url.searchParams.get(key); if (entry) params.set(key, entry); } return calendarPath + (params.size ? `?${params}` : '');
    } catch { return calendarPath; }
}
export function candidateInterviewHref(id: string, returnTo?: string) { const back = candidateCalendarReturnPath(returnTo); return `${calendarPath}/${encodeURIComponent(id)}${back === calendarPath ? '' : '?' + new URLSearchParams({ returnTo: back })}`; }

export function interviewCalendarFile(item: CandidateInterview) {
    const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
    const instant = (value: string) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TalentAI//Lich phong van//VI', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${item.id}@talentai`, `DTSTAMP:${instant(item.updatedAt ?? item.createdAt ?? item.startTime)}`, `DTSTART:${instant(item.startTime)}`, `DTEND:${instant(item.endTime)}`, `SUMMARY:${escape(`Phỏng vấn · ${item.jobTitle || item.company?.name || 'TalentAI'}`)}`, `DESCRIPTION:${escape(item.message || item.round || '')}`, `LOCATION:${escape(item.mode === 'online' ? item.meetingUrl || 'Trực tuyến' : item.location || 'Trực tiếp')}`, `STATUS:${item.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT', 'END:VCALENDAR'];
    const encoder = new TextEncoder();
    return lines.map(line => { const folded: string[] = []; let segment = ''; for (const char of line) { if (encoder.encode(segment + char).length > 75) { folded.push(segment); segment = ' '; } segment += char; } folded.push(segment); return folded.join('\r\n'); }).join('\r\n') + '\r\n';
}
