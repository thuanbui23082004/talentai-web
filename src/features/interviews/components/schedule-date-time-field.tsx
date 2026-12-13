'use client';

import type { Ref } from 'react';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';

/** Keep the existing local datetime value while reusing the shared calendar. */
export function ScheduleDateTimeField({ id, label, value, onChange, onBlur, inputRef, invalid, describedBy, error }: {
    id: string; label: string; value: string; onChange: (value: string) => void; onBlur: () => void;
    inputRef: Ref<HTMLButtonElement>; invalid: boolean; describedBy?: string; error?: string;
}) {
    const [day = '', time = ''] = value.split('T');
    const suffix = id === 'iw-start' ? 'bắt đầu' : 'kết thúc';
    return <div className="iw-datetime-field" role="group" aria-labelledby={`${id}-label`}>
        <span id={`${id}-label`} className="iw-datetime-label">{label} <span>*</span></span>
        <div className="iw-datetime-controls">
            <DatePicker id={`${id}-date`} ref={inputRef} value={day} required onValueChange={next => onChange(`${next}T${time || '09:00'}`)} onBlur={onBlur}
                aria-label={`Ngày ${suffix}`} aria-invalid={invalid} aria-describedby={describedBy} className="iw-booking-date" />
            <Input id={`${id}-time`} type="time" step={60} required value={time} onChange={event => onChange(`${day}T${event.target.value}`)} onBlur={onBlur}
                aria-label={`Giờ ${suffix}`} aria-invalid={invalid} aria-describedby={describedBy} />
        </div>
        {error && <span className="iw-field-error" id={describedBy} role="alert">{error}</span>}
    </div>;
}
