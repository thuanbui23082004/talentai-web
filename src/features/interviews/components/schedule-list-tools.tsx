'use client';

import { useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { CalendarDays, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { dateLabel } from '../scheduling';

export function ScheduleListTools({ search, from, to, datesValid, change, searchLabel = 'Tìm lịch trong khoảng đang xem', searchPlaceholder = 'Tìm ứng viên, vị trí tuyển dụng…', searchRole }: { search: string; from: string; to: string; datesValid: boolean; change: (values: Record<string, string | undefined>) => void; searchLabel?: string; searchPlaceholder?: string; searchRole?: 'searchbox' }) {
    const [open, setOpen] = useState(false);
    const rangeText = from && to ? `${dateLabel(from)} – ${dateLabel(to)}` : from ? `Từ ${dateLabel(from)}` : to ? `Đến ${dateLabel(to)}` : 'Khoảng ngày';
    return <div className="iw-list-tools">
        <label className="iw-list-search"><Search size={17} aria-hidden="true" /><Input role={searchRole} aria-label={searchLabel} placeholder={searchPlaceholder} value={search} onChange={event => change({ q: event.target.value || undefined })} />{search && <button type="button" aria-label="Xóa tìm kiếm" title="Xóa tìm kiếm" onClick={() => change({ q: undefined })}><X size={16} /></button>}</label>
        <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger render={<Button variant="outline" className="iw-range-button" aria-label="Khoảng ngày" />}><CalendarDays size={17} aria-hidden="true" /><span>{rangeText}</span></Popover.Trigger>
            <Popover.Portal><Popover.Positioner side="bottom" align="end" sideOffset={6} collisionPadding={16} className="z-[60]">
                <Popover.Popup className="iw-range-popover" aria-label="Chọn khoảng ngày"><h3>Khoảng ngày</h3><div className="iw-range-fields">
                    <label htmlFor="iw-filter-from">Từ ngày<DatePicker id="iw-filter-from" aria-label="Từ ngày" placeholder="Chọn ngày" value={from} onValueChange={value => change({ from: value || undefined })} /></label>
                    <label htmlFor="iw-filter-to">Đến ngày<DatePicker id="iw-filter-to" aria-label="Đến ngày" placeholder="Chọn ngày" value={to} onValueChange={value => change({ to: value || undefined })} /></label>
                </div>{!datesValid && <p className="iw-field-error" role="alert">Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.</p>}
                    <div className="iw-range-actions"><Button variant="ghost" onClick={() => change({ from: undefined, to: undefined })}>Đặt lại</Button><Button disabled={!datesValid} onClick={() => setOpen(false)}>Xong</Button></div>
                </Popover.Popup>
            </Popover.Positioner></Popover.Portal>
        </Popover.Root>
    </div>;
}
