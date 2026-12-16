'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { PageTitle } from '@/components/shared/page-heading';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { Modal, ModalContent } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useSession } from '@/features/auth';
import { INTERVIEW_TIMEZONE } from '@/lib/api/recruiter-interview-schemas';
import { useSchedule, useScheduleClock } from '../hooks/use-schedule';
import { useInterviewIdentities } from '../hooks/use-interview-identities';
import { scheduleKeys } from '../schedule-query-keys';
import { readScheduleJobs } from '../services/schedule-options';
import { addDays, dateLabel, displayStatus, interviewInRange, localDay, localInputToISO, timeLabel, visibleRange } from '../scheduling';
import { interviewManagementMessages } from '../management-messages';
import { monthRange, shiftMonth } from '../calendar';
import type { InterviewFilter, InterviewView } from '../types';
import { calendarReturnPath, interviewDetailHref } from '../schedule-navigation';
import { AgendaCalendar, MonthCalendar, TimeCalendar } from './schedule-calendar';
import { ScheduleFormDialog } from './schedule-form';
import { ScheduleMiniCalendar } from './schedule-mini-calendar';
import { ScheduleFilters, scheduleFilters } from './schedule-filters';
import { ScheduleListTools } from './schedule-list-tools';
import { ScheduleNextInterview } from './schedule-next-interview';
import { ScheduleMoveDialog } from './schedule-move-dialog';
import type { InterviewMove } from '../schedule-move';
import { ScheduleError, ScheduleLoading } from './schedule-shared';
import './schedule.css';
import './schedule-layout.css';
import './schedule-refinements.css';
import './schedule-cards.css';
import './schedule-workspace-shell.css';
import './schedule-day-events.css';
import './schedule-grid-cards.css';

const views: { value: InterviewView; label: string }[] = [{ value: 'agenda', label: 'Danh sách' }, { value: 'day', label: 'Ngày' }, { value: 'week', label: 'Tuần' }, { value: 'month', label: 'Tháng' }];
function validDay(value: string | null, fallback: string) { return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && Number(value.slice(0, 4)) > 99 ? value : fallback; }
function subscribeViewport(callback: () => void) { window.addEventListener('resize', callback); return () => window.removeEventListener('resize', callback); }
const viewportSnapshot = () => window.innerWidth <= 640 ? 'mobile' : window.innerWidth <= 900 ? 'tablet' : 'desktop';
const serverViewport = () => 'desktop';

export function ScheduleWorkspace() {
    const params = useSearchParams(); const pathname = usePathname(); const router = useRouter(); const { user } = useSession();
    const { toast } = useToast();
    const viewport = useSyncExternalStore(subscribeViewport, viewportSnapshot, serverViewport);
    const compact = viewport !== 'desktop';
    const now = useScheduleClock(); const today = localDay(new Date(now).toISOString());
    const day = validDay(params.get('date'), today);
    const view = views.some(option => option.value === params.get('view')) ? params.get('view') as InterviewView : 'agenda';
    const filter = scheduleFilters.includes(params.get('filter') as InterviewFilter) ? params.get('filter') as InterviewFilter : 'all';
    const [miniMonth, setMiniMonth] = useState(day.slice(0, 7));
    const [panel, setPanel] = useState<'date' | 'filters' | null>(null);
    const [move, setMove] = useState<InterviewMove>();
    const [newSchedule, setNewSchedule] = useState<{ day: string; startHour?: number; applicationId?: string; jobId?: string } | undefined>(() => params.get('create') === '1' ? { day, applicationId: params.get('applicationId') ?? undefined, jobId: params.get('jobId') ?? undefined } : undefined);
    const selectedId = params.get('interview'); const selectedJob = params.get('jobId') || undefined;
    const returnTo = calendarReturnPath(`${pathname}?${params}`);
    const detailHref = (id: string) => interviewDetailHref(id, returnTo);
    useEffect(() => { if (selectedId) router.replace(interviewDetailHref(selectedId, returnTo)); }, [selectedId, returnTo, router]);
    const from = params.get('from') || '', to = params.get('to') || '', search = params.get('q') || '';
    const datesValid = (!from || validDay(from, '') === from) && (!to || validDay(to, '') === to) && (!from || !to || from <= to);
    const range = viewport === 'mobile' && view === 'agenda' ? { from: day, to: addDays(day, 6) } : visibleRange(day, view);
    const visibleQuery = { from: datesValid && from ? from : range.from, to: datesValid && to ? to : range.to, jobId: selectedJob };
    const miniRange = monthRange(miniMonth);
    // One date coverage request feeds both calendars. Job/status/search filters
    // are local, so changing them cannot trigger another calendar waterfall.
    const query = useSchedule({ from: [visibleQuery.from, miniRange.from].sort()[0], to: [visibleQuery.to, miniRange.to].sort().at(-1) });
    const identities = useInterviewIdentities(query.data?.flatMap(item => item.jobId ? [item.jobId] : []));
    const jobs = useQuery({ queryKey: scheduleKeys.jobs(user?.id), queryFn: ({ signal }) => readScheduleJobs(signal), enabled: user?.role === 'recruiter', retry: false });
    function change(values: Record<string, string | undefined>) {
        const next = new URLSearchParams(window.location.search);
        for (const [key, value] of Object.entries(values)) if (value) next.set(key, value); else next.delete(key);
        window.history.replaceState(null, '', `${pathname}${next.size ? '?' + next : ''}`);
    }
    function selectDay(value: string, nextView?: InterviewView) { setMiniMonth(value.slice(0, 7)); change({ date: value, ...(nextView ? { view: nextView } : {}), from: undefined, to: undefined }); }
    function navigate(direction: number) {
        if (view === 'week' || view === 'day') selectDay(addDays(day, direction * (view === 'week' ? 7 : 1)));
        else selectDay(shiftMonth(day.slice(0, 7), direction) + '-01');
    }
    function openSchedule(date: string, hour?: number) {
        // Read the clock at the click, including when a page has been left open.
        const clickedAt = Date.now();
        const current = new Date(clickedAt).toISOString();
        const currentDay = localDay(current);
        if (date < currentDay || hour !== undefined && Date.parse(localInputToISO(`${date}T${String(hour).padStart(2, '0')}:00`, INTERVIEW_TIMEZONE)) <= clickedAt) {
            toast({ title: interviewManagementMessages.Interviews.futureTimeRequired, variant: 'info' }, 'interview-past-slot');
            return;
        }
        // The general CTA has no chosen time; suggest the next future hour today.
        const startHour = hour ?? (date === currentDay ? Math.max(9, Number(timeLabel(current).slice(0, 2)) + 1) : 9);
        setNewSchedule({ day: startHour === 24 ? addDays(date, 1) : date, startHour: startHour % 24 });
    }
    const needle = search.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
    const visible = (query.data ?? []).filter(item => interviewInRange(item, visibleQuery) && (!needle || [item.candidate?.fullName, item.jobTitle, item.round].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().includes(needle)) && (filter === 'all' || displayStatus(item) === filter)).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    const active = Boolean(filter !== 'all' || selectedJob || from || to || search);
    const resetFilters = () => change({ filter: undefined, jobId: undefined, from: undefined, to: undefined, q: undefined });
    const weekday = dateLabel(day, { weekday: 'long' }).toLocaleLowerCase('vi-VN');
    const dayTitle = `${weekday.charAt(0).toLocaleUpperCase('vi-VN') + weekday.slice(1)}, ${dateLabel(day)}`;
    const rangeTitle = view === 'day' ? dayTitle : view === 'week' || view === 'agenda' ? `${dateLabel(range.from)} – ${dateLabel(range.to)}` : dateLabel(day, { month: 'long', year: 'numeric' });
    const miniCalendar = <ScheduleMiniCalendar wide month={miniMonth} day={day} today={today} items={query.data ?? []} onMonthChange={setMiniMonth} onSelectDay={date => { selectDay(date); setPanel(null); }} />;
    const filterFields = <ScheduleFilters filter={filter} jobId={selectedJob} jobs={jobs.data ?? []} jobsLoading={jobs.isPending} jobsError={jobs.isError ? jobs.error : null} active={active} change={change} reset={resetFilters} retryJobs={() => void jobs.refetch()} />;

    return <div className="interview-workspace iw-schedule-workspace">
        <header className="iw-page-heading"><PageTitle>Lịch phỏng vấn</PageTitle><Button onClick={() => openSchedule(day)}><Plus size={17} aria-hidden="true" />Đặt lịch</Button></header>
        <nav className="iw-topbar" aria-label="Điều hướng lịch phỏng vấn">
            <div className="iw-date-navigation">
                <div className="iw-arrows"><Tooltip content="Khoảng trước"><Button variant="ghost" size="icon" aria-label="Khoảng trước" onClick={() => navigate(-1)}><ChevronLeft size={18} /></Button></Tooltip><Tooltip content="Khoảng sau"><Button variant="ghost" size="icon" aria-label="Khoảng sau" onClick={() => navigate(1)}><ChevronRight size={18} /></Button></Tooltip></div>
                <Button variant="outline" className="iw-today-button" onClick={() => selectDay(today)}>Hôm nay</Button>
                {compact ? <button type="button" className="iw-mobile-date" aria-label="Chọn ngày" title="Chọn ngày" onClick={() => setPanel('date')}><CalendarDays size={17} aria-hidden="true" /><span>{dateLabel(day)}</span></button> : <h2>{rangeTitle}</h2>}
            </div>
            <div className="iw-toolbar-actions">
                {compact && <Button variant="outline" className="iw-filter-toggle" onClick={() => setPanel('filters')} aria-label="Bộ lọc" aria-haspopup="dialog"><SlidersHorizontal size={17} aria-hidden="true" />Bộ lọc{active && <i aria-label="Đang áp dụng bộ lọc" />}</Button>}
                <Tooltip content="Làm mới lịch"><Button variant="ghost" size="icon" aria-label="Làm mới lịch phỏng vấn" disabled={query.isFetching} onClick={() => { void query.refetch(); }}><RefreshCw size={17} className={query.isFetching ? 'animate-spin' : undefined} /></Button></Tooltip>
                <div className="iw-view-switch" role="group" aria-label="Chế độ xem lịch">{views.map(option => <button type="button" key={option.value} aria-pressed={view === option.value} onClick={() => change({ view: option.value, from: undefined, to: undefined })}>{option.label}</button>)}</div>
            </div>
        </nav>
        <div className="iw-layout">
            {!compact && <aside className="iw-sidebar" aria-label="Ngày và bộ lọc phỏng vấn">{miniCalendar}<section className="iw-sidebar-filters" aria-label="Lọc lịch phỏng vấn">{filterFields}</section></aside>}
            <section className="iw-main-calendar" aria-label="Lịch phỏng vấn của doanh nghiệp">
                <ScheduleListTools search={search} from={from} to={to} datesValid={datesValid} change={change} />
                {!datesValid ? <div className="iw-error" role="alert">Khoảng ngày không hợp lệ. Hãy kiểm tra lại bộ lọc.</div> : query.isPending ? <ScheduleLoading /> : query.isError ? <ScheduleError error={query.error} retry={() => void query.refetch()} /> : view === 'agenda' ? <AgendaCalendar identities={identities.data} items={visible} anchor={day} filtered={active} clear={resetFilters} detailHref={detailHref} create={() => openSchedule(day)} /> : view === 'month' ? <MonthCalendar identities={identities.data} day={day} items={visible} detailHref={detailHref} select={date => selectDay(date, 'day')} /> : <TimeCalendar onMove={setMove} identities={identities.data} day={day} items={visible} filtered={active} clear={resetFilters} nextAction={view === 'day' ? <ScheduleNextInterview day={day} select={date => selectDay(date, 'day')} /> : undefined} week={view === 'week'} detailHref={detailHref} create={openSchedule} />}
            </section>
        </div>
        <Modal open={panel === 'date'} onOpenChange={open => { if (!open) setPanel(null); }}><ModalContent title="Chọn ngày phỏng vấn" className="iw-dialog iw-date-picker">{miniCalendar}</ModalContent></Modal>
        <Modal open={panel === 'filters'} onOpenChange={open => { if (!open) setPanel(null); }}><ModalContent title="Bộ lọc lịch" className="iw-dialog iw-filter-sheet" style={{ translate: '0 0', transform: 'none' }}>{filterFields}<Button className="iw-apply-filters" onClick={() => setPanel(null)}>Xem lịch</Button></ModalContent></Modal>
        {newSchedule && <ScheduleFormDialog {...newSchedule} close={() => { setNewSchedule(undefined); if (params.has('create')) change({ create: undefined, applicationId: undefined }); }} />}
        {move && <ScheduleMoveDialog move={move} items={query.data ?? []} avatarUrl={identities.data?.[move.item.applicationId]?.avatarUrl} close={() => setMove(undefined)} />}
    </div>;
}
