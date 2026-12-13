'use client';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useCandidateInterviews } from '../hooks/use-candidate-interviews';
import { useInterviewIdentities } from '../hooks/use-interview-identities';
import { useScheduleClock } from '../hooks/use-schedule';
import { dateLabel, timeLabel } from '../scheduling';
import { candidateInterviewHref } from '../candidate-scheduling';
import { interviewCardContent } from '../schedule-presentation';
import { ScheduleAvatar, ScheduleStatus } from './schedule-shared';
import { CandidateInterviewError } from './candidate-interview-shared';
import './schedule.css';
import './candidate-interviews.css';

export function CandidateUpcomingInterviews({ applicationId }: { applicationId?: string }) {
    const query = useCandidateInterviews(applicationId ? { applicationId } : {}); const now = useScheduleClock();
    const identities = useInterviewIdentities();
    const upcoming = (item: NonNullable<typeof query.data>[number]) => item.status === 'scheduled' && ['pending', 'accepted'].includes(item.invitationStatus) && Date.parse(item.endTime) > now;
    const items = [...(query.data ?? [])].filter(item => applicationId || upcoming(item)).sort((a, b) => upcoming(a) !== upcoming(b) ? upcoming(a) ? -1 : 1 : upcoming(a) ? Date.parse(a.startTime) - Date.parse(b.startTime) : Date.parse(b.startTime) - Date.parse(a.startTime)).slice(0, 3);
    return <section className="ci-upcoming" aria-label={applicationId ? 'Phỏng vấn của hồ sơ' : 'Phỏng vấn sắp tới'}><header><h2>{applicationId ? 'Phỏng vấn của hồ sơ' : 'Phỏng vấn sắp tới'}</h2><Link href={`/candidate/interviews${applicationId ? '?' + new URLSearchParams({ applicationId }) : ''}`}>Xem lịch</Link></header>{query.isPending ? <p className="ci-widget-empty" role="status">Đang tải lịch phỏng vấn…</p> : query.isError ? <CandidateInterviewError error={query.error} retry={() => void query.refetch()} /> : !items.length ? <p className="ci-widget-empty">{applicationId ? 'Chưa có lịch phỏng vấn cho hồ sơ này.' : 'Chưa có lịch phỏng vấn sắp tới. Lời mời mới sẽ xuất hiện tại đây.'}</p> : <ul>{items.map(item => { const card = interviewCardContent(item, 'candidate', identities.data?.[item.applicationId]); return <li key={item.id}><Link className="ci-upcoming-item" href={candidateInterviewHref(item.id)}><time dateTime={item.startTime}><strong>{dateLabel(item.startTime).slice(0, 5)}</strong><span>{timeLabel(item.startTime)}</span></time><ScheduleAvatar name={card.avatarName} src={card.avatarUrl} company small /><span className="ci-upcoming-copy"><strong>{card.title}</strong><span>{card.subtitle}</span></span><ScheduleStatus item={item} /><ChevronRight size={15} aria-hidden="true" /></Link></li>; })}</ul>}</section>;
}
