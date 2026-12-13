'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Tooltip } from '@/components/ui/tooltip';
import { monthRange, shiftMonth } from '../calendar';
import { dateLabel, localDay, monthDates } from '../scheduling';
import type { RecruiterInterview } from '../types';

type MiniCalendarProps = {
    month: string;
    day: string;
    today: string;
    items: RecruiterInterview[];
    onMonthChange: (month: string) => void;
    onSelectDay: (day: string) => void;
};

export function ScheduleMiniCalendar({ month, day, today, items, onMonthChange, onSelectDay }: MiniCalendarProps) {
    const dates = monthDates(month);
    const lastDate = dates.indexOf(monthRange(month).to);
    const visibleDates = dates.slice(0, Math.ceil((lastDate + 1) / 7) * 7);
    const scheduledDays = new Set(items.filter(item => item.status !== 'cancelled').map(item => localDay(item.startTime)));

    return <section className="iw-mini-calendar" aria-label="Chọn ngày phỏng vấn">
        <header>
            <div className="iw-mini-month-title"><h3>Tháng {Number(month.slice(5))}, {month.slice(0, 4)}</h3></div>
            <div className="iw-mini-month-navigation">
                <Tooltip content="Tháng trước"><button type="button" aria-label="Tháng trước" onClick={() => onMonthChange(shiftMonth(month, -1))}><ChevronLeft size={16} /></button></Tooltip>
                <Tooltip content="Tháng sau"><button type="button" aria-label="Tháng sau" onClick={() => onMonthChange(shiftMonth(month, 1))}><ChevronRight size={16} /></button></Tooltip>
            </div>
        </header>
        <div className="iw-mini-weekdays" aria-hidden="true">{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(label => <span key={label}>{label}</span>)}</div>
        <div className="iw-mini-grid">{visibleDates.map(date => <button
            type="button" key={date}
            aria-label={`Chọn ngày ${dateLabel(date)}`}
            aria-pressed={date === day}
            aria-current={date === today ? 'date' : undefined}
            className={`${date === today ? 'iw-mini-today ' : ''}${date.slice(0, 7) !== month ? 'iw-mini-outside' : ''}`}
            onClick={() => onSelectDay(date)}
        ><span>{Number(date.slice(-2))}</span>{scheduledDays.has(date) && <i aria-hidden="true" />}</button>)}</div>
        <div className="iw-mini-footer"><span><i aria-hidden="true" />Ngày có phỏng vấn</span></div>
    </section>;
}
