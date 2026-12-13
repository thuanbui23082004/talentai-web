import { ApiError } from '@/lib/api';
import { INTERVIEW_TIMEZONE } from '@/lib/api/recruiter-interview-schemas';
import type { InterviewFilter, InterviewView, RecruiterInterview } from './types';

export const interviewStatusLabels = { all: 'Tất cả lịch hẹn', draft: 'Bản nháp', pending: 'Chờ phản hồi', accepted: 'Đã xác nhận', declined: 'Đã từ chối', completed: 'Đã hoàn thành', cancelled: 'Đã hủy' };
export const resultLabels = { passed: 'Đạt yêu cầu', failed: 'Chưa phù hợp', need_more: 'Cần đánh giá thêm' };
export const historyActionLabels: Record<string, string> = { invited: 'Gửi lời mời phỏng vấn', responded: 'Ứng viên phản hồi lời mời' };
export const historyLabels: Record<string, string> = { created: 'Tạo lịch phỏng vấn', updated: 'Cập nhật thông tin', rescheduled: 'Thay đổi lịch phỏng vấn', invitation_sent: 'Gửi lời mời phỏng vấn', invitation_resent: 'Gửi lại lời mời', cancelled: 'Hủy lịch phỏng vấn', accepted: 'Ứng viên xác nhận', declined: 'Ứng viên từ chối', result_recorded: 'Ghi kết quả phỏng vấn', result_updated: 'Cập nhật kết quả', application_closed: 'Đóng lịch theo hồ sơ ứng tuyển' };
export function dateLabel(value: string, options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }, timezone = INTERVIEW_TIMEZONE) {
    return new Intl.DateTimeFormat('vi-VN', { ...options, timeZone: timezone }).format(new Date(value.length === 10 ? value + 'T05:00:00Z' : value));
}
export const timeLabel = (value: string, timezone = INTERVIEW_TIMEZONE) => dateLabel(value, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, timezone);
export function interviewDuration(item: Pick<RecruiterInterview, 'startTime' | 'endTime'>) { return `${Math.max(1, Math.round((Date.parse(item.endTime) - Date.parse(item.startTime)) / 60000))} phút`; }
export function interviewModeLabel(item: Pick<RecruiterInterview, 'mode' | 'meetingUrl' | 'location'>) {
    if (item.mode === 'offline') return item.location ? `Trực tiếp · ${item.location}` : 'Trực tiếp';
    try {
        const host = new URL(item.meetingUrl ?? '').hostname.toLowerCase();
        if (host === 'meet.google.com') return 'Trực tuyến · Google Meet';
        if (host === 'zoom.us' || host.endsWith('.zoom.us')) return 'Trực tuyến · Zoom';
        if (host === 'teams.microsoft.com' || host === 'teams.live.com') return 'Trực tuyến · Microsoft Teams';
    } catch { /* A missing meeting link does not identify a platform. */ }
    return 'Trực tuyến';
}
export function localDay(value: string, timezone = INTERVIEW_TIMEZONE) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}
export function addDays(day: string, count: number) {
    const date = new Date(day + 'T12:00:00Z'); date.setUTCDate(date.getUTCDate() + count); return date.toISOString().slice(0, 10);
}
export function weekStart(day: string) {
    const weekday = new Date(day + 'T12:00:00Z').getUTCDay(); return addDays(day, -((weekday + 6) % 7));
}
export function visibleRange(day: string, view: InterviewView) {
    if (view === 'day') return { from: day, to: day };
    if (view === 'week') { const from = weekStart(day); return { from, to: addDays(from, 6) }; }
    const first = day.slice(0, 7) + '-01';
    const last = addDays(new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 1)).toISOString().slice(0, 10), -1);
    return view === 'month' ? { from: weekStart(first), to: addDays(weekStart(first), 41) } : { from: first, to: last };
}
export function monthDates(month: string) {
    const first = month + '-01'; const from = weekStart(first); return Array.from({ length: 42 }, (_, index) => addDays(from, index));
}
export function toLocalInput(value: string, timezone = INTERVIEW_TIMEZONE) {
    return localDay(value, timezone) + 'T' + timeLabel(value, timezone);
}
export function localInputToISO(value: string, timezone: string) {
    const target = Date.parse(value + ':00Z');
    if (!Number.isFinite(target)) throw new Error('Ngày giờ không hợp lệ.');
    let instant = target;
    for (let attempt = 0; attempt < 3; attempt++) {
        const local = toLocalInput(new Date(instant).toISOString(), timezone);
        const difference = target - Date.parse(local + ':00Z');
        instant += difference;
        if (!difference) return new Date(instant).toISOString();
    }
    throw new Error('Ngày giờ không tồn tại trong múi giờ đã chọn.');
}
export function matchesDay(item: RecruiterInterview, day: string) {
    return localDay(item.startTime) <= day && localDay(new Date(Date.parse(item.endTime) - 1).toISOString()) >= day;
}
export function displayStatus(item: RecruiterInterview): Exclude<InterviewFilter, 'all'> {
    return item.status === 'scheduled' ? item.invitationStatus : item.status;
}
export function canRecordResult(item: RecruiterInterview, now = Date.now()) {
    return item.status !== 'cancelled' && item.invitationStatus === 'accepted' && Date.parse(item.endTime) <= now;
}
export function canSendInvitation(item: RecruiterInterview) {
    return item.status === 'scheduled' && ['draft', 'pending'].includes(item.invitationStatus);
}
export function interviewMessage(error: unknown) {
    if (!(error instanceof ApiError)) return 'Không thể tải hoặc lưu lịch phỏng vấn. Vui lòng thử lại.';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    if (error.status === 404) return 'Không tìm thấy buổi phỏng vấn hoặc hồ sơ thuộc doanh nghiệp.';
    if (error.code === 'INTERVIEW_TIME_CONFLICT') return 'Ứng viên đã có lịch phỏng vấn trong khoảng này. Hãy chọn thời gian khác.';
    if (error.code === 'CANDIDATE_EMAIL_MISSING') return 'Hồ sơ ứng tuyển chưa có email ứng viên. Hãy kiểm tra lại hồ sơ trước khi gửi lời mời.';
    if (error.code === 'INTERVIEW_NOT_FINISHED') return 'Buổi phỏng vấn chưa kết thúc. Bạn có thể ghi kết quả sau giờ kết thúc đã hẹn.';
    if (error.code === 'INTERVIEW_ALREADY_RESPONDED') return 'Ứng viên đã phản hồi lời mời. Hãy đổi lịch nếu cần yêu cầu xác nhận lại.';
    if (error.code === 'INVALID_APPLICATION_STATUS') return 'Hồ sơ không còn ở trạng thái cho phép đặt hoặc cập nhật lịch phỏng vấn.';
    if (error.code === 'IDEMPOTENCY_KEY_REUSED') return 'Yêu cầu trước đã được xử lý. Hãy kiểm tra lịch đã tạo trước khi gửi lại.';
    if (error.status === 409) return 'Lịch vừa thay đổi hoặc không còn cho phép thao tác. Hãy tải lại dữ liệu trước khi thử lại; nội dung bạn nhập vẫn được giữ.';
    if (error.status === 422) return 'Thông tin chưa hợp lệ. Hãy kiểm tra ngày giờ, hình thức và các trường bắt buộc.';
    if (error.status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.';
    return 'Dịch vụ phỏng vấn tạm gián đoạn. Vui lòng thử lại.';
}
export function initials(name = '') { return name.trim().split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase() || '?'; }

/** Split simultaneous appointments into columns, independently for each overlap group. */
export function layoutDay(items: RecruiterInterview[], day: string, minimumDisplayMinutes = 0) {
    const segments = items.filter(item => matchesDay(item, day)).map(item => ({ item,
        start: localDay(item.startTime) < day ? 0 : Number(timeLabel(item.startTime).slice(0, 2)) * 60 + Number(timeLabel(item.startTime).slice(3)),
        end: localDay(item.endTime) > day ? 1440 : Number(timeLabel(item.endTime).slice(0, 2)) * 60 + Number(timeLabel(item.endTime).slice(3)),
        column: 0, columns: 1,
    })).sort((a, b) => a.start - b.start || b.end - a.end);
    let group: typeof segments = [], groupEnd = -1;
    const finish = () => { const columns = Math.max(1, ...group.map(event => event.column + 1)); group.forEach(event => { event.columns = columns; }); group = []; };
    for (const event of segments) {
        if (event.start >= groupEnd) { finish(); groupEnd = -1; }
        const visibleEnd = (segment: typeof event) => Math.max(segment.end, segment.start + minimumDisplayMinutes);
        const used = new Set(group.filter(other => visibleEnd(other) > event.start).map(other => other.column));
        while (used.has(event.column)) event.column++;
        group.push(event); groupEnd = Math.max(groupEnd, visibleEnd(event));
    }
    finish(); return segments;
}
export function mergeInterviewSnapshots(previous: unknown, next: RecruiterInterview[]) {
    if (!Array.isArray(previous)) return next;
    const known = new Map((previous as RecruiterInterview[]).map(item => [item.id, item]));
    return next.map(item => { const old = known.get(item.id); return old && old.version > item.version ? old : item; });
}
export function interviewInRange(item: RecruiterInterview, query: { jobId?: string; from?: string; to?: string }) {
    return (!query.jobId || item.jobId === query.jobId) && (!query.from || localDay(new Date(Date.parse(item.endTime) - 1).toISOString()) >= query.from) && (!query.to || localDay(item.startTime) <= query.to);
}
