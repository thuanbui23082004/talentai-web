'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight, MapPin, Plus, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { addDays, dateLabel, displayStatus, interviewDuration, interviewModeLabel, interviewStatusLabels, layoutDay, localDay, matchesDay, monthDates, timeLabel, weekStart } from '../scheduling';
import type { RecruiterInterview } from '../types';
import { ScheduleAvatar, ScheduleEmpty, ScheduleStatus } from './schedule-shared';
import { useScheduleClock } from '../hooks/use-schedule';
import type { InterviewIdentityMap } from '../services/interview-identities';
import { ScheduleAppointmentCard } from './schedule-appointment-card';
import { ScheduleTimeDrag, ScheduleTimeColumn } from './schedule-time-drag';
import { ScheduleTimeEvent } from './schedule-time-event';
import { ScheduleEventPreview } from './schedule-event-preview';
import type { InterviewMove } from '../schedule-move';

type Audience = 'recruiter' | 'candidate';
type CalendarActions = { items: RecruiterInterview[]; detailHref: (id: string) => string; filtered?: boolean; clear?: () => void; audience?: Audience; identities?: InterviewIdentityMap };
const nameOf = (item: RecruiterInterview, audience: Audience = 'recruiter') => audience === 'candidate' ? item.jobTitle || 'Buổi phỏng vấn' : item.candidate?.fullName || 'Ứng viên';
const secondaryOf = (item: RecruiterInterview, audience: Audience = 'recruiter') => audience === 'candidate' ? item.company?.name || 'Doanh nghiệp tuyển dụng' : item.jobTitle || 'Vị trí tuyển dụng';
const eventLabel = (item: RecruiterInterview, audience: Audience = 'recruiter') => `${nameOf(item, audience)}, ${timeLabel(item.startTime)}–${timeLabel(item.endTime)}, ${interviewStatusLabels[displayStatus(item)]}`;
const eventTooltip = (item: RecruiterInterview, audience: Audience = 'recruiter') => <span><strong>{nameOf(item, audience)}</strong><br />{secondaryOf(item, audience)}{item.round && <><br />{item.round}</>}<br />{dateLabel(item.startTime)} · {timeLabel(item.startTime)}–{timeLabel(item.endTime)} · {interviewDuration(item)}<br />{interviewModeLabel(item)}<br />{interviewStatusLabels[displayStatus(item)]}</span>;

export function AgendaCalendar({ items, detailHref, create, filtered, clear, anchor, identities, audience = 'recruiter' }: CalendarActions & { create?: () => void; anchor: string; identities?: InterviewIdentityMap }) {
    if (!items.length) return <ScheduleEmpty action={create} filtered={filtered} clear={clear} />;
    const groups = new Map<string, RecruiterInterview[]>();
    for (const item of [...items].sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))) {
        const day = localDay(item.startTime); groups.set(day, [...(groups.get(day) ?? []), item]);
    }
    const ordered = [...groups].sort(([a], [b]) => a >= anchor && b < anchor ? -1 : a < anchor && b >= anchor ? 1 : a >= anchor ? a.localeCompare(b) : b.localeCompare(a));
    return <div className="iw-agenda">{ordered.map(([day, events]) => <section className="iw-agenda-group" key={day} aria-label={dateLabel(day)}>
        <header className="iw-agenda-date"><h3>{dateLabel(day, { weekday: 'long' })}, {dateLabel(day).slice(0, 5)}</h3><span>{events.length} buổi phỏng vấn</span></header>
        <div className="iw-agenda-events">{events.map(item => audience === 'recruiter' ? <ScheduleAppointmentCard key={item.id} item={item} href={detailHref(item.id)} identity={identities?.[item.applicationId]} /> : <article key={item.id} className={`iw-appointment iw-event-${displayStatus(item)}`}>
            <Link href={detailHref(item.id)} className="iw-appointment-open" aria-label={`Xem chi tiết ${eventLabel(item, audience)}`}>
                <span className="iw-appointment-time"><time dateTime={item.startTime}>{timeLabel(item.startTime)}</time><span>{timeLabel(item.endTime)}</span>{localDay(item.startTime) !== localDay(item.endTime) && <small>→ {dateLabel(item.endTime, { day: '2-digit', month: '2-digit' })}</small>}</span>
                <span className="iw-appointment-person"><ScheduleAvatar name={audience === 'candidate' ? item.company?.name : nameOf(item)} src={identities?.[item.applicationId]?.avatarUrl} small /><span className="iw-appointment-body"><strong>{nameOf(item, audience)}</strong><span className="iw-appointment-role">{secondaryOf(item, audience)} · {item.mode === 'online' ? 'Trực tuyến' : 'Trực tiếp'}</span>{item.round?.trim() && <span className="iw-appointment-round">{item.round}</span>}</span></span>
                <ScheduleStatus item={item} /><ChevronRight className="iw-appointment-chevron" size={17} aria-hidden="true" />
            </Link>
        </article>)}</div>
    </section>)}</div>;
}

export function TimeCalendar({ day, items, week, detailHref, create, filtered, clear, nextAction, identities, onMove, audience = 'recruiter' }: CalendarActions & { day: string; week: boolean; create?: (day: string, hour: number) => void; nextAction?: ReactNode; onMove?: (move: InterviewMove) => void }) {
    const now = useScheduleClock(); const scroll = useRef<HTMLDivElement>(null);
    const hourHeight = audience === 'recruiter' && !week ? 160 : 56, minuteHeight = hourHeight / 60;
    const minimumCardHeight = audience === 'recruiter' ? week ? 64 : 156 : 32;
    const days = week ? Array.from({ length: 7 }, (_, index) => addDays(weekStart(day), index)) : [day];
    const segments = days.map(date => layoutDay(items, date, (minimumCardHeight + 4) / minuteHeight));
    const firstHour = Math.min(8, ...segments.flat().map(event => Math.floor(event.start / 60)));
    const lastHour = Math.max(18, ...segments.flat().map(event => Math.ceil(event.end / 60)));
    const hours = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);
    const maxColumns = Math.max(1, ...segments.flat().map(event => event.columns));
    // Absolute cards need enough tail room even when their readable height is
    // larger than their duration. Keep the stored times and start position exact.
    const tailPadding = Math.max(40, ...segments.flat().map(event => (event.start - lastHour * 60) * minuteHeight + Math.max(minimumCardHeight, (event.end - event.start) * minuteHeight - 4) + 18));
    const minimumWeekColumn = audience === 'candidate' ? Math.max(100, maxColumns * 110) : Math.max(140, maxColumns * 130);
    const today = localDay(new Date(now).toISOString());
    const nowMinutes = Number(timeLabel(new Date(now).toISOString()).slice(0, 2)) * 60 + Number(timeLabel(new Date(now).toISOString()).slice(3));
    const onlyOutsideBusinessHours = segments.flat().length > 0 && segments.flat().every(event => event.start >= 18 * 60 || event.end <= 8 * 60);
    const initialHour = audience === 'recruiter' && !week && !segments.every(events => events.length === 0)
        ? Math.max(firstHour, Math.floor(Math.min(...segments.flat().map(event => event.start)) / 60) - 1)
        : onlyOutsideBusinessHours ? Math.floor(Math.min(...segments.flat().map(event => event.start)) / 60) : 8;
    useEffect(() => { if (scroll.current) scroll.current.scrollTop = Math.max(0, (initialHour - firstHour) * hourHeight); }, [day, week, firstHour, initialHour, hourHeight]);
    const empty = segments.every(events => events.length === 0);
    return <ScheduleTimeDrag now={now} onMove={onMove} scrollRef={scroll}><div className="iw-time-view">{empty && <div className="iw-day-empty" role="status"><p>{filtered ? 'Không có lịch phù hợp' : week ? 'Chưa có lịch phỏng vấn trong tuần' : `Chưa có lịch phỏng vấn ngày ${dateLabel(day).slice(0, 5)}`}</p>{filtered ? <Button variant="ghost" onClick={clear}>Xóa bộ lọc</Button> : nextAction}</div>}<div ref={scroll} className={`iw-time-scroll${week ? ' iw-week-view' : ' iw-day-view'}`}><div className="iw-time-calendar" style={{ '--iw-day-count': days.length, '--iw-hour-height': `${hourHeight}px`, minWidth: week ? 68 + 7 * minimumWeekColumn : 68 + maxColumns * (audience === 'recruiter' ? 420 : 150) } as CSSProperties}>
        <div className="iw-time-heading"><span>GMT+7</span>{week && days.map(date => <div key={date} className={`iw-time-day${date === today ? ' iw-is-today' : ''}${date === day ? ' iw-is-selected' : ''}`}><span>{dateLabel(date, { weekday: 'short' })}</span><strong>{date.slice(-2)}</strong></div>)}</div>
        <div className="iw-time-body"><div className="iw-hours" aria-hidden="true">{hours.map(hour => <div key={hour}>{String(hour).padStart(2, '0')}:00</div>)}<div className="iw-hour-end">{String(lastHour).padStart(2, '0')}:00</div></div>
            {days.map((date, index) => <ScheduleTimeColumn key={date} day={date} firstHour={firstHour} minuteHeight={minuteHeight} paddingBottom={tailPadding} enabled={!!onMove}>
                {hours.map(hour => create ? <button type="button" className="iw-hour-slot" key={hour} title={`Đặt lịch ${String(hour).padStart(2, '0')}:00`} aria-label={`Đặt lịch ${hour}:00 ngày ${dateLabel(date)}`} onClick={() => create(date, hour)}><span><Plus size={14} />Đặt lịch</span></button> : <div className="iw-hour-slot iw-readonly-slot" key={hour} aria-hidden="true" />)}
                {segments[index].map(({ item, start, end, column, columns }) => {
                    const height = Math.max(minimumCardHeight, (end - start) * minuteHeight - 4); const compact = height < (audience === 'candidate' ? 48 : 72);
                    if (audience === 'recruiter') return <ScheduleTimeEvent key={item.id} item={item} day={date} href={detailHref(item.id)} week={week} now={now} minuteHeight={minuteHeight} movable={!!onMove} identity={identities?.[item.applicationId]} tooltip={eventTooltip(item)} label={eventLabel(item)} style={{ top: (start - firstHour * 60) * minuteHeight + 2, height, left: `calc(${column * 100 / columns}% + 6px)`, width: `calc(${100 / columns}% - 12px)` }} />;
                    return <article key={item.id} data-interview-id={item.id} className={`iw-time-event iw-event-${displayStatus(item)}${compact ? ' iw-short-event' : ''}`}
                        style={{ top: (start - firstHour * 60) * minuteHeight + 2, height, left: `calc(${column * 100 / columns}% + 4px)`, width: `calc(${100 / columns}% - 8px)` }}>
                        <Tooltip content={eventTooltip(item, audience)}><Link href={detailHref(item.id)} className="iw-time-event-open" aria-label={eventLabel(item, audience)}>
                            {compact ? <span className="iw-short-line"><time>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}</time><span aria-hidden="true">·</span><strong>{nameOf(item, audience)}</strong></span> : <><span className="iw-time-event-head"><strong>{nameOf(item, audience)}</strong></span><span className="iw-time-event-meta"><time>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}</time><span className="iw-event-job">{secondaryOf(item, audience)}</span></span></>}
                        </Link></Tooltip>
                    </article>;
                })}
                {date === today && nowMinutes >= firstHour * 60 && nowMinutes < lastHour * 60 && <div className="iw-now-line" aria-label="Thời gian hiện tại" style={{ top: (nowMinutes - firstHour * 60) * minuteHeight }}><span /></div>}
            </ScheduleTimeColumn>)}
        </div>
    </div></div></div></ScheduleTimeDrag>;
}

export function MonthCalendar({ day, items, select, detailHref, identities, audience = 'recruiter' }: CalendarActions & { day: string; select: (day: string) => void }) {
    const today = localDay(new Date().toISOString());
    const limit = audience === 'recruiter' ? 2 : 3;
    return <div className={`iw-month-scroll${audience === 'recruiter' ? ' iw-month-modern' : ''}`}><div className="iw-month-calendar"><div className="iw-month-weekdays">{['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'].map(label => <span key={label}>{label}</span>)}</div><div className="iw-month-grid">{monthDates(day.slice(0, 7)).map(date => {
        const events = items.filter(item => matchesDay(item, date)).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
        return <div className={`iw-month-cell${date.slice(0, 7) !== day.slice(0, 7) ? ' iw-other-month' : ''}${date === today ? ' iw-today-cell' : ''}`} key={date}>
            <div className="iw-month-date-row"><button type="button" className={`iw-month-day${date === today ? ' iw-is-today' : ''}${date === day ? ' iw-is-selected' : ''}`} onClick={() => select(date)} aria-label={`Xem lịch ngày ${dateLabel(date)}`}>{Number(date.slice(-2))}</button>{audience === 'recruiter' && date === today && <span className="iw-month-today-label">Hôm nay</span>}</div>
            {events.slice(0, limit).map(item => audience === 'recruiter' ? <ScheduleEventPreview key={item.id} item={item} href={detailHref(item.id)} identity={identities?.[item.applicationId]}>
                <Link className={`iw-month-event iw-grid-card-open iw-event-${displayStatus(item)}`} href={detailHref(item.id)} prefetch={false} aria-label={eventLabel(item)}>
                    <span className="iw-grid-card-time"><i aria-hidden="true" /><time>{timeLabel(item.startTime)}–{timeLabel(item.endTime)}</time>{item.mode === 'online' ? <Video size={12} aria-hidden="true" /> : <MapPin size={12} aria-hidden="true" />}</span>
                    <strong className="iw-month-event-name">{nameOf(item)}</strong><span className="iw-grid-card-job">{secondaryOf(item)}</span><span className="sr-only"><ScheduleStatus item={item} /></span>
                </Link>
            </ScheduleEventPreview> : <Tooltip key={item.id} content={eventTooltip(item, audience)}><Link className={`iw-month-event iw-event-${displayStatus(item)}`} href={detailHref(item.id)} aria-label={eventLabel(item, audience)}><span className="iw-month-event-title"><time>{timeLabel(item.startTime)}</time><strong>{nameOf(item, audience)}</strong></span><ScheduleStatus item={item} /></Link></Tooltip>)}
            {events.length > limit && <button type="button" className="iw-month-more" onClick={() => select(date)}>+{events.length - limit} lịch khác</button>}
        </div>;
    })}</div></div></div>;
}
