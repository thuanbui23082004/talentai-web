'use client';

import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { interviewStatusLabels } from '../scheduling';
import type { InterviewFilter } from '../types';
import { ScheduleError } from './schedule-shared';

export const scheduleFilters: InterviewFilter[] = ['all', 'pending', 'accepted', 'completed', 'draft', 'declined', 'cancelled'];
type FilterOption = { value: string; label: string; status?: InterviewFilter };

export function ScheduleFilterSelect({ id, label, value, options, loading, onChange }: { id: string; label: string; value: string; options: FilterOption[]; loading?: boolean; onChange: (value: string) => void }) {
    const selected = options.find(option => option.value === value) ?? options[0];
    return <div className="iw-filter-field"><label id={`${id}-label`} htmlFor={id}>{label}</label>
        <Select value={value} items={options} disabled={loading} onValueChange={next => { if (next !== null) onChange(next); }}>
            <SelectTrigger id={id} className="iw-filter-select" aria-labelledby={`${id}-label`}>
                <SelectValue><span className="iw-filter-selected-value">{selected?.status && <i aria-hidden="true" className={`iw-status-dot iw-dot-${selected.status}`} />}<span>{loading ? 'Đang tải vị trí…' : selected?.label}</span></span></SelectValue>
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false} sideOffset={6} className="iw-filter-menu">
                {options.map(option => <SelectItem key={option.value} value={option.value}><span className="iw-filter-option-content">{option.status && <i aria-hidden="true" className={`iw-status-dot iw-dot-${option.status}`} />}<span className="iw-filter-option-label">{option.label}</span></span></SelectItem>)}
            </SelectContent>
        </Select>
    </div>;
}

type FilterProps = {
    filter: InterviewFilter; jobId?: string; jobs: { id: string; title: string }[];
    jobsLoading: boolean; jobsError: Error | null; active: boolean;
    change: (values: Record<string, string | undefined>) => void;
    reset: () => void; retryJobs: () => void;
};

export function ScheduleFilters({ filter, jobId, jobs, jobsLoading, jobsError, active, change, reset, retryJobs }: FilterProps) {
    return <div className="iw-filter-fields">
        <div className="iw-filter-heading"><h3>Bộ lọc</h3><Button variant="ghost" disabled={!active} onClick={reset}>Đặt lại</Button></div>
        <ScheduleFilterSelect id="iw-filter-status" label="Trạng thái" value={filter} options={scheduleFilters.map(value => ({ value, label: interviewStatusLabels[value], status: value }))} onChange={value => change({ filter: value === 'all' ? undefined : value })} />
        <ScheduleFilterSelect id="iw-filter-job" label="Vị trí tuyển dụng" value={jobId ?? ''} loading={jobsLoading} options={[{ value: '', label: 'Tất cả vị trí' }, ...jobs.map(job => ({ value: job.id, label: job.title }))]} onChange={value => change({ jobId: value || undefined })} />
        {jobsError && <ScheduleError error={jobsError} retry={retryJobs} />}
    </div>;
}
