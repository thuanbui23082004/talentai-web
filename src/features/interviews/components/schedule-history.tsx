'use client';
import { useSession } from '@/features/auth';
import { useScheduleHistory } from '../hooks/use-schedule';
import { dateLabel, historyActionLabels, historyLabels, interviewStatusLabels, localDay, timeLabel } from '../scheduling';
import type { RecruiterInterview } from '../types';
import { ScheduleError, ScheduleLoading } from './schedule-shared';

function moment(value: string) { return `${timeLabel(value)}, ${dateLabel(value)}`; }

export function InterviewHistory({ item }: { item: RecruiterInterview }) {
    const history = useScheduleHistory(item.id); const { user } = useSession();
    const entries = [...(history.data?.items ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const dates = [...new Set(entries.map(entry => localDay(entry.createdAt)))];
    return <section className="iw-detail-card iw-history"><h2>Lịch sử hoạt động</h2><p className="iw-section-description">Thay đổi lịch hẹn và phản hồi từ ứng viên.</p>
        {history.isPending ? <ScheduleLoading /> : history.isError ? <ScheduleError error={history.error} retry={() => void history.refetch()} /> : !entries.length ? <p className="iw-section-description">Chưa có lịch sử thay đổi.</p> : dates.map(day => <section className="iw-history-day" key={day}><h3>{dateLabel(day)}</h3><ol>{entries.filter(entry => localDay(entry.createdAt) === day).map(entry => {
            const actor = entry.actorId === user?.id ? 'Bạn' : entry.actorId === item.candidate?.id ? item.candidate.fullName : `Tài khoản ${entry.actorId}`;
            const changedTime = entry.before && entry.after && (entry.before.startTime !== entry.after.startTime || entry.before.endTime !== entry.after.endTime);
            const response = ['accepted', 'declined', 'responded'].includes(entry.action) ? entry.after?.invitationStatus : undefined;
            return <li key={entry.id}><span className="iw-history-dot" /><div><div className="iw-history-line"><time dateTime={entry.createdAt}>{timeLabel(entry.createdAt)}</time><strong>{historyLabels[entry.action] ?? historyActionLabels[entry.action] ?? 'Cập nhật lịch phỏng vấn'}</strong></div><p className="iw-history-actor">{actor}</p>
                {changedTime && entry.before && entry.after && <dl className="iw-history-change"><div><dt>Trước</dt><dd>{moment(entry.before.startTime)} – {moment(entry.before.endTime)}</dd></div><div><dt>Sau</dt><dd>{moment(entry.after.startTime)} – {moment(entry.after.endTime)}</dd></div></dl>}
                {response && <p>Phản hồi: {interviewStatusLabels[response]}</p>}{entry.after?.declineReason && response === 'declined' && <p className="iw-preserve">{entry.after.declineReason}</p>}
                {entry.action === 'cancelled' && entry.after?.cancelReason && <p className="iw-preserve">{entry.after.cancelReason}</p>}
            </div></li>;
        })}</ol></section>)}
    </section>;
}
