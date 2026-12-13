'use client';

import { useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
    wide?: boolean;
};

function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
    const [open, setOpen] = useState(false);
    const year = Number(month.slice(0, 4));
    return <Popover.Root open={open} onOpenChange={setOpen}>
        <h3 className="iw-mini-month-title">
            <Popover.Trigger className="iw-mini-month-switch" title="Chọn tháng và năm">
                Tháng {Number(month.slice(5))}, {year}<ChevronDown size={13} aria-hidden="true" />
            </Popover.Trigger>
        </h3>
        <Popover.Portal>
            <Popover.Positioner side="bottom" align="center" sideOffset={8} collisionPadding={12} className="z-[70]">
                <Popover.Popup className="iw-month-picker-popup" role="dialog" aria-label="Chọn tháng và năm">
                    <div>
                        <label>Tháng
                            <select value={Number(month.slice(5))} onChange={event => onChange(`${year}-${event.target.value.padStart(2, '0')}`)}>
                                {Array.from({ length: 12 }, (_, index) => <option key={index} value={index + 1}>Tháng {index + 1}</option>)}
                            </select>
                        </label>
                        <label>Năm
                            <select value={year} onChange={event => onChange(`${event.target.value}-${month.slice(5)}`)}>
                                {Array.from({ length: 21 }, (_, index) => year - 10 + index).map(value => <option key={value} value={value}>{value}</option>)}
                            </select>
                        </label>
                    </div>
                    <Button variant="outline" onClick={() => setOpen(false)}>Xong</Button>
                </Popover.Popup>
            </Popover.Positioner>
        </Popover.Portal>
    </Popover.Root>;
}

export function ScheduleMiniCalendar({ month, day, today, items, onMonthChange, onSelectDay, wide = false }: MiniCalendarProps) {
    const dates = monthDates(month);
    const lastDate = dates.indexOf(monthRange(month).to);
    const visibleDates = dates.slice(0, Math.ceil((lastDate + 1) / 7) * 7);
    const intervals = items.filter(item => item.status !== 'cancelled').map(item => ({ from: localDay(item.startTime), to: localDay(new Date(Date.parse(item.endTime) - 1).toISOString()) }));
    const countForDay = (date: string) => intervals.filter(item => item.from <= date && item.to >= date).length;
    const year = Number(month.slice(0, 4));
    const monthTitle = `Tháng ${Number(month.slice(5))}, ${year}`;
    const previous = <Tooltip content="Tháng trước"><button type="button" aria-label="Tháng trước" onClick={() => onMonthChange(shiftMonth(month, -1))}><ChevronLeft size={16} aria-hidden="true" /></button></Tooltip>;
    const next = <Tooltip content="Tháng sau"><button type="button" aria-label="Tháng sau" onClick={() => onMonthChange(shiftMonth(month, 1))}><ChevronRight size={16} aria-hidden="true" /></button></Tooltip>;

    return <section className={`iw-mini-calendar${wide ? ' iw-mini-calendar-wide' : ''}`} aria-label="Chọn ngày phỏng vấn">
        <header>
            {wide ? <>{previous}<MonthPicker month={month} onChange={onMonthChange} />{next}</> : <>
                <div className="iw-mini-month-title"><h3>{monthTitle}</h3></div>
                <div className="iw-mini-month-navigation">{previous}{next}</div>
            </>}
        </header>
        <div className="iw-mini-weekdays" aria-hidden="true">{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(label => <span key={label}>{label}</span>)}</div>
        <div className="iw-mini-grid">{visibleDates.map(date => <button
            type="button" key={date}
            aria-label={`Chọn ngày ${dateLabel(date)}`}
            aria-pressed={date === day}
            aria-current={date === today ? 'date' : undefined}
            title={`${dateLabel(date)} · ${countForDay(date)} buổi phỏng vấn`}
            className={`${date === today ? 'iw-mini-today ' : ''}${date.slice(0, 7) !== month ? 'iw-mini-outside' : ''}`}
            onClick={() => onSelectDay(date)}
        ><span>{Number(date.slice(-2))}</span>{countForDay(date) > 0 && <i aria-hidden="true" />}</button>)}</div>
        <div className="iw-mini-footer"><span><i aria-hidden="true" />Ngày có phỏng vấn</span>{wide && <span>{dateLabel(day).slice(0, 5)}: {countForDay(day)} buổi</span>}</div>
    </section>;
}
