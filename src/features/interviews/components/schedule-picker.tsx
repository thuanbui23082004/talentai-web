'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, BriefcaseBusiness, Check, ChevronRight, Search, Users } from 'lucide-react';
import { CandidateAvatar } from '@/components/shared/candidate-avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScheduleError } from './schedule-shared';

export type SchedulePickerOption = { id: string; title: string; description?: string; avatarUrl?: string };

export function SchedulePicker({ kind, options, selected, loading, error, retry, back, choose }: {
    kind: 'job' | 'applicant'; options: SchedulePickerOption[]; selected: string;
    loading: boolean; error: unknown; retry: () => void; back: () => void; choose: (id: string) => void;
}) {
    const [search, setSearch] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => searchRef.current?.focus()); });
        return () => cancelAnimationFrame(frame);
    }, []);
    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase('vi').trim();
    const query = normalize(search);
    const visible = options.filter(option => normalize(`${option.title} ${option.description ?? ''}`).includes(query));
    const noun = kind === 'job' ? 'vị trí' : 'ứng viên';
    function navigate(event: KeyboardEvent<HTMLDivElement>) {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const rows = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('.iw-picker-row') ?? []);
        if (!rows.length) return;
        event.preventDefault();
        const current = rows.indexOf(document.activeElement as HTMLButtonElement);
        const index = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : event.key === 'ArrowDown' ? Math.min(current + 1, rows.length - 1) : Math.max(current - 1, 0);
        rows[index].focus();
    }
    return <div className="iw-picker">
        <Button type="button" variant="ghost" className="iw-picker-back" onClick={back}><ArrowLeft size={16} />Quay lại</Button>
        <div className="iw-picker-search"><Search size={17} aria-hidden="true" /><Input ref={searchRef} aria-label={`Tìm ${noun}`} placeholder={kind === 'job' ? 'Tìm theo tên vị trí…' : 'Tìm theo tên hoặc email…'} value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); listRef.current?.querySelector<HTMLButtonElement>('.iw-picker-row')?.focus(); } }} /></div>
        <div className="iw-picker-list" ref={listRef} role="group" aria-label={`Danh sách ${noun}`} onKeyDown={navigate} aria-busy={loading}>
            {loading ? <div className="iw-picker-loading" role="status"><p>Đang tải {noun}…</p>{[0, 1, 2].map(key => <div key={key} className="iw-picker-skeleton"><i /><span /></div>)}</div>
                : error ? <ScheduleError error={error} retry={retry} />
                    : !visible.length ? <div className="iw-picker-empty" role="status">{kind === 'job' ? <BriefcaseBusiness size={24} aria-hidden="true" /> : <Users size={24} aria-hidden="true" />}<strong>{query ? `Không tìm thấy ${noun} phù hợp` : kind === 'job' ? 'Chưa có vị trí tuyển dụng' : 'Chưa có ứng viên đã qua sàng lọc cho vị trí này'}</strong><p>{query ? 'Thử tên khác hoặc xóa từ khóa tìm kiếm.' : kind === 'job' ? 'Vị trí tuyển dụng của bạn sẽ hiển thị tại đây.' : 'Ứng viên đủ điều kiện sẽ xuất hiện sau khi được sàng lọc.'}</p>{query && <Button variant="outline" onClick={() => { setSearch(''); searchRef.current?.focus(); }}>Xóa tìm kiếm</Button>}</div>
                        : visible.map(option => <button key={option.id} type="button" className="iw-picker-row" aria-pressed={selected === option.id} onClick={() => choose(option.id)}>
                            {kind === 'applicant' || option.avatarUrl ? <CandidateAvatar name={option.title} src={option.avatarUrl} className="iw-picker-avatar" /> : <BriefcaseBusiness className="iw-picker-job-icon" size={20} aria-hidden="true" />}
                            <span className="iw-picker-copy"><strong>{option.title}</strong>{option.description && <small>{option.description}</small>}</span>
                            {selected === option.id ? <Check size={18} className="iw-picker-check" aria-label="Đang chọn" /> : <ChevronRight size={17} className="iw-picker-chevron" aria-hidden="true" />}
                        </button>)}
        </div>
    </div>;
}
