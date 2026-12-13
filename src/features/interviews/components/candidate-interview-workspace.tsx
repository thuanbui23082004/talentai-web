'use client';
import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { CalendarDays, ChevronLeft, ChevronRight, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { CandidatePageTitle } from '@/components/layout/candidate/candidate-page-title';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { Tooltip } from '@/components/ui/tooltip';
import { useCandidateInterviews } from '../hooks/use-candidate-interviews';
import { useInterviewIdentities } from '../hooks/use-interview-identities';
import { useScheduleClock } from '../hooks/use-schedule';
import { addDays, dateLabel, displayStatus, interviewInRange, localDay, visibleRange } from '../scheduling';
import { isCalendarValue } from '@/lib/calendar';
import { shiftMonth } from '../calendar';
import { candidateCalendarReturnPath, candidateInterviewHref, candidateStatusLabels, canRespondToInterview } from '../candidate-scheduling';
import { interviewCardContent } from '../schedule-presentation';
import type { InterviewView } from '../types';
import { AgendaCalendar, MonthCalendar, TimeCalendar } from './schedule-calendar';
import { ScheduleMiniCalendar } from './schedule-mini-calendar';
import { ScheduleFilterSelect } from './schedule-filters';
import { ScheduleListTools } from './schedule-list-tools';
import { ScheduleLoading } from './schedule-shared';
import { CandidateInterviewError } from './candidate-interview-shared';
import './schedule.css';
import './schedule-layout.css';
import './schedule-refinements.css';
import './schedule-cards.css';
import './schedule-workspace-shell.css';
import './schedule-day-events.css';
import './schedule-grid-cards.css';
import './candidate-interviews.css';
import './candidate-schedule-workspace.css';

const views = [{ value: 'agenda', label: 'Danh sách' }, { value: 'day', label: 'Ngày' }, { value: 'week', label: 'Tuần' }, { value: 'month', label: 'Tháng' }] as const;
const subscribe = (callback: () => void) => { window.addEventListener('resize', callback); return () => window.removeEventListener('resize', callback); };
const isCompact = () => window.innerWidth <= 900;
const serverCompact = () => false;
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLocaleLowerCase('vi-VN');
export function CandidateInterviewWorkspace() {
    const params = useSearchParams(); const pathname = usePathname(); const compact = useSyncExternalStore(subscribe, isCompact, serverCompact);
    const now = useScheduleClock(); const today = localDay(new Date(now).toISOString());
    const rawDay = params.get('date') ?? ''; const day = /^\d{4}-\d{2}-\d{2}$/.test(rawDay) && !isNaN(Date.parse(rawDay)) && new Date(rawDay).toISOString().slice(0, 10) === rawDay ? rawDay : today;
    const view = views.some(option => option.value === params.get('view')) ? params.get('view') as InterviewView : 'agenda';
    const rawFilter = params.get('filter') ?? 'all'; const filter = Object.hasOwn(candidateStatusLabels, rawFilter) ? rawFilter as keyof typeof candidateStatusLabels : 'all';
    const company = params.get('company') ?? '', search = params.get('q') ?? '', applicationId = params.get('applicationId') ?? undefined;
    const from = params.get('from') ?? '', to = params.get('to') ?? '';
    const validFrom = isCalendarValue(from, 'date') ? from : '';
    const validTo = isCalendarValue(to, 'date') ? to : '';
    const datesValid = (!from || !!validFrom) && (!to || !!validTo) && (!from || !to || from <= to);
    const query = useCandidateInterviews(applicationId ? { applicationId } : {});
    const identities = useInterviewIdentities();
    const [month, setMonth] = useState(day.slice(0, 7)); const [panel, setPanel] = useState<'date' | 'filters' | null>(null);
    const range = visibleRange(day, view); const items = query.data ?? [];
    const dateRange = { from: validFrom || range.from, to: validTo || range.to };
    const pending = items.filter(item => canRespondToInterview(item, now)).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    const needle = normalize(search);
    const visible = items.filter(item => {
        const card = interviewCardContent(item, 'candidate', identities.data?.[item.applicationId]);
        return datesValid && (filter === 'all' || displayStatus(item) === filter) && (!company || item.company?.id === company) && (!needle || normalize(`${card.title} ${card.subtitle} ${item.round ?? ''}`).includes(needle)) && interviewInRange(item, dateRange);
    });
    const companies = [...new Map(items.filter(item => item.company).map(item => [item.company!.id, item.company!])).values()];
    const active = filter !== 'all' || !!company || !!search || !!from || !!to;
    function change(values: Record<string, string | undefined>) { const next = new URLSearchParams(window.location.search); for (const [key, value] of Object.entries(values)) if (value) next.set(key, value); else next.delete(key); window.history.replaceState(null, '', `${pathname}${next.size ? '?' + next : ''}`); }
    function select(date: string, nextView?: InterviewView) { setMonth(date.slice(0, 7)); change({ date, from: undefined, to: undefined, ...(nextView ? { view: nextView } : {}) }); }
    const clear = () => change({ filter: undefined, company: undefined, q: undefined, from: undefined, to: undefined });
    const detailHref = (id: string) => candidateInterviewHref(id, candidateCalendarReturnPath(`${pathname}?${params}`));
    const mini = <ScheduleMiniCalendar wide month={month} day={day} today={today} items={items} onMonthChange={setMonth} onSelectDay={date => { select(date); setPanel(null); }} />;
    const fields = <div className="iw-filter-fields"><div className="iw-filter-heading"><h3>Bộ lọc</h3><Button variant="ghost" disabled={!active} onClick={clear}>Đặt lại</Button></div><ScheduleFilterSelect id="ci-status" label="Trạng thái" value={filter} options={Object.entries(candidateStatusLabels).map(([value, label]) => ({ value, label }))} onChange={value => change({ filter: value === 'all' ? undefined : value })} /><ScheduleFilterSelect id="ci-company" label="Doanh nghiệp" value={company} options={[{ value: '', label: 'Tất cả doanh nghiệp' }, ...companies.map(company => ({ value: company.id, label: company.name }))]} onChange={value => change({ company: value || undefined })} /></div>;
    const nextInterview = items.filter(item => item.status === 'scheduled' && item.invitationStatus !== 'declined' && localDay(item.startTime) > day).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))[0];
    const title = view === 'day' ? `${dateLabel(day, { weekday: 'long' })}, ${dateLabel(day)}` : view === 'week' || view === 'agenda' ? `${dateLabel(dateRange.from)} – ${dateLabel(dateRange.to)}` : dateLabel(day, { month: 'long', year: 'numeric' });
    return <div className="candidate-page interview-workspace ci-workspace iw-schedule-workspace"><header className="ci-page-heading iw-page-heading"><div><CandidatePageTitle>Lịch phỏng vấn</CandidatePageTitle><p>Theo dõi lịch hẹn và phản hồi lời mời từ nhà tuyển dụng.</p></div><Link href="/candidate/applications" className="ci-applications-link">Hồ sơ ứng tuyển<ChevronRight size={16} aria-hidden="true" /></Link></header>
        {!query.isError && pending.length > 0 && <section className="ci-invitation-banner" aria-label="Lời mời cần phản hồi"><div><strong>{pending.length} lời mời đang chờ bạn phản hồi</strong><p>Kiểm tra thời gian và xác nhận lịch phù hợp với bạn.</p></div><Button variant="outline" onClick={() => { select(localDay(pending[0].startTime), 'agenda'); change({ filter: 'pending', company: undefined, q: undefined }); }}>Xem lời mời</Button></section>}
        {applicationId && <div className="ci-application-scope"><span>Đang xem lịch của hồ sơ ứng tuyển</span><Button variant="ghost" onClick={() => change({ applicationId: undefined })}>Xem tất cả lịch</Button></div>}
        <nav className="iw-topbar" aria-label="Điều hướng lịch phỏng vấn"><div className="iw-date-navigation"><div className="iw-arrows">{[-1, 1].map(direction => <Tooltip key={direction} content={direction < 0 ? 'Khoảng trước' : 'Khoảng sau'}><Button variant="ghost" size="icon" aria-label={direction < 0 ? 'Khoảng trước' : 'Khoảng sau'} onClick={() => select(view === 'day' || view === 'week' ? addDays(day, direction * (view === 'week' ? 7 : 1)) : shiftMonth(day.slice(0, 7), direction) + '-01')}>{direction < 0 ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}</Button></Tooltip>)}</div><Button variant="outline" className="iw-today-button" onClick={() => select(today)}>Hôm nay</Button>{compact ? <Button variant="outline" className="ci-date-button" onClick={() => setPanel('date')}><CalendarDays size={16} />{dateLabel(day)}</Button> : <h2>{title}</h2>}</div><div className="iw-toolbar-actions">{compact && <Button variant="outline" onClick={() => setPanel('filters')}><SlidersHorizontal size={16} />Bộ lọc</Button>}<Tooltip content="Làm mới lịch"><Button variant="ghost" size="icon" aria-label="Làm mới lịch" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={17} className={query.isFetching ? 'animate-spin' : undefined} /></Button></Tooltip><div className="iw-view-switch" role="group" aria-label="Chế độ xem lịch">{views.map(option => <button type="button" key={option.value} aria-pressed={view === option.value} onClick={() => change({ view: option.value, from: undefined, to: undefined })}>{option.label}</button>)}</div></div></nav>
        <div className="iw-layout">{!compact && <aside className="iw-sidebar" aria-label="Ngày và bộ lọc">{mini}<section className="iw-sidebar-filters">{fields}</section><p className="ci-timezone-note">Giờ Việt Nam · GMT+7</p></aside>}<section className="iw-main-calendar" aria-label="Lịch phỏng vấn của bạn"><ScheduleListTools search={search} from={validFrom} to={validTo} datesValid={datesValid} change={change} searchRole="searchbox" searchLabel="Tìm vị trí, doanh nghiệp hoặc vòng phỏng vấn" searchPlaceholder="Tìm vị trí, doanh nghiệp, vòng phỏng vấn…" />{!datesValid ? <div className="iw-error" role="alert">Khoảng ngày không hợp lệ. Hãy kiểm tra lại bộ lọc.</div> : query.isPending ? <ScheduleLoading /> : query.isError ? <CandidateInterviewError error={query.error} retry={() => void query.refetch()} /> : view === 'agenda' ? <AgendaCalendar identities={identities.data} audience="candidate" items={visible} detailHref={detailHref} anchor={day} filtered={active} clear={clear} /> : view === 'month' ? <MonthCalendar identities={identities.data} audience="candidate" day={day} items={visible} detailHref={detailHref} select={date => select(date, 'day')} /> : <TimeCalendar identities={identities.data} audience="candidate" day={day} items={visible} detailHref={detailHref} week={view === 'week'} filtered={active} clear={clear} nextAction={nextInterview ? <Button variant="ghost" onClick={() => select(localDay(nextInterview.startTime), 'day')}>Đến lịch tiếp theo</Button> : undefined} />}</section></div>
        <Modal open={panel !== null} onOpenChange={open => { if (!open) setPanel(null); }}><ModalContent title={panel === 'date' ? 'Chọn ngày phỏng vấn' : 'Bộ lọc lịch phỏng vấn'} className={`ci-mobile-dialog${panel === 'filters' ? ' ci-filter-dialog' : ''}`} style={panel === 'filters' ? { translate: '0 0', transform: 'none' } : undefined}>{panel === 'date' ? mini : <>{fields}<Button className="ci-apply-filter" onClick={() => setPanel(null)}>Xem lịch</Button></>}</ModalContent></Modal>
    </div>;
}
