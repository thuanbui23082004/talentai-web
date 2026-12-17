'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm, useFormState, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, MapPin, Users, Video } from 'lucide-react';
import { CandidateAvatar } from '@/components/shared/candidate-avatar';
import { Modal, ModalContent } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { useSession } from '@/features/auth';
import { useJobApplicant } from '@/features/applications';
import { INTERVIEW_TIMEZONE } from '@/lib/api/recruiter-interview-schemas';
import { ApiError } from '@/lib/api';
import type { components } from '@/lib/api/generated/schema';
import { scheduleFormSchema, type ScheduleForm } from '../schemas/schedule-form';
import { useScheduleClock, useScheduleMutations } from '../hooks/use-schedule';
import { scheduleKeys } from '../schedule-query-keys';
import { readScheduleApplicants, readScheduleJobs } from '../services/schedule-options';
import { readRecruiterInterview } from '../services/recruiter-interviews';
import { addDays, dateLabel, localDay, localInputToISO, timeLabel, toLocalInput } from '../scheduling';
import type { RecruiterInterview } from '../types';
import { ScheduleAvatar, ScheduleError } from './schedule-shared';
import { SchedulePicker } from './schedule-picker';
import { ScheduleDateTimeField } from './schedule-date-time-field';
import './schedule.css';
import './schedule-form-layout.css';

export function ScheduleFormDialog({ item, day, startHour = 9, applicationId, jobId, lockedApplicant, close }: {
    item?: RecruiterInterview; day?: string; startHour?: number; applicationId?: string; jobId?: string; lockedApplicant?: components['schemas']['JobApplicant']; close: () => void;
}) {
    const { user } = useSession(); const { toast } = useToast(); const actions = useScheduleMutations(); const now = useScheduleClock();
    const request = useRef<{ fingerprint: string; key: string } | undefined>(undefined);
    const [confirm, setConfirm] = useState<ScheduleForm | null>(null);
    const [editSnapshot, setEditSnapshot] = useState(item);
    const [reviewSnapshot, setReviewSnapshot] = useState<RecruiterInterview>();
    const [picker, setPicker] = useState<'job' | 'applicant' | null>(null);
    const returnFocus = useRef<'job' | 'applicant' | null>(null);
    useEffect(() => {
        if (picker || !returnFocus.current) return;
        const id = returnFocus.current === 'job' ? 'iw-job' : 'iw-applicant';
        // Base UI first restores a removed focused element to the popup itself.
        // Focus the replacement card after that restoration frame has completed.
        let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { document.getElementById(id)?.focus(); returnFocus.current = null; }); });
        return () => cancelAnimationFrame(frame);
    }, [picker]);
    const reload = useMutation({ mutationFn: () => readRecruiterInterview(item!.id), retry: false, onSuccess: setReviewSnapshot });
    const formId = useId();
    const initialDay = day || addDays(localDay(new Date(now).toISOString()), 1);
    const form = useForm<ScheduleForm>({ resolver: zodResolver(scheduleFormSchema), mode: 'onChange', defaultValues: {
        jobId: item?.jobId ?? lockedApplicant?.jobId ?? jobId ?? '', applicationId: item?.applicationId ?? lockedApplicant?.id ?? applicationId ?? '', round: item?.round ?? '',
        start: item ? toLocalInput(item.startTime, item.timezone) : `${initialDay}T${String(startHour).padStart(2, '0')}:00`,
        end: item ? toLocalInput(item.endTime, item.timezone) : startHour === 23 ? `${addDays(initialDay, 1)}T00:00` : `${initialDay}T${String(startHour + 1).padStart(2, '0')}:00`,
        timezone: item?.timezone ?? INTERVIEW_TIMEZONE, mode: item?.mode ?? 'online', meetingUrl: item?.meetingUrl ?? '',
        location: item?.location ?? '', message: item ? item.message ?? '' : 'Chúng tôi trân trọng mời bạn tham gia phỏng vấn. Vui lòng xác nhận thời gian tham dự hoặc đề xuất thời gian khác nếu cần.', interviewers: item?.interviewers ?? [],
    } });
    const selectedJob = useWatch({ control: form.control, name: 'jobId' });
    const selectedApplication = useWatch({ control: form.control, name: 'applicationId' });
    const { errors } = useFormState({ control: form.control });
    const mode = useWatch({ control: form.control, name: 'mode' });
    const jobs = useQuery({ queryKey: scheduleKeys.jobs(user?.id), queryFn: ({ signal }) => readScheduleJobs(signal), enabled: !item && !lockedApplicant, retry: false });
    const fixedId = item?.applicationId ?? lockedApplicant?.id;
    const editingApplicant = useJobApplicant(fixedId ?? '');
    const applicants = useQuery({ queryKey: scheduleKeys.applicants(user?.id, selectedJob), queryFn: ({ signal }) => readScheduleApplicants(selectedJob, signal), enabled: !item && !lockedApplicant && !!selectedJob, retry: false });
    const selectedApplicant = lockedApplicant ? editingApplicant.data ?? lockedApplicant : applicants.data?.find(app => app.id === selectedApplication);
    const fixedEligible = !lockedApplicant || editingApplicant.isSuccess && editingApplicant.data.jobId === lockedApplicant.jobId && ['shortlisted', 'interview_scheduled'].includes(editingApplicant.data.status);
    const selectedPosition = jobs.data?.find(job => job.id === selectedJob);
    const noApplicants = !!selectedJob && applicants.isSuccess && !applicants.data.length;
    function returnToForm(kind: 'job' | 'applicant') {
        returnFocus.current = kind;
        setPicker(null);
    }
    const busy = actions.create.isPending || actions.update.isPending || reload.isPending;
    const error = actions.create.error || actions.update.error || reload.error;
    const conflict = actions.update.error instanceof ApiError && actions.update.error.status === 409;
    const needsReview = !!item && (!!conflict || !!reviewSnapshot || !!editSnapshot && item.version > editSnapshot.version);
    const fieldError = (name: keyof ScheduleForm) => errors[name] ? <span className="iw-field-error" id={`iw-error-${name}`} role="alert">{errors[name]?.message}</span> : null;
    const accessibility = (name: keyof ScheduleForm) => ({ 'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `iw-error-${name}` : undefined });
    async function save(values: ScheduleForm, sendInvitation: boolean) {
        if (needsReview || busy) return;
        if (!item && (!selectedApplicant || (lockedApplicant ? !fixedEligible || editingApplicant.isError || editingApplicant.isFetching : applicants.isError || applicants.isFetching))) {
            setConfirm(null); form.setError('applicationId', { message: 'Hãy tải và chọn lại ứng viên đủ điều kiện trước khi lưu lịch.' }); return;
        }
        if (Date.parse(localInputToISO(values.start, values.timezone)) <= Date.now()) {
            setConfirm(null); form.setError('start', { message: 'Chọn thời gian bắt đầu trong tương lai.' }); return;
        }
        const input = { applicationId: values.applicationId, round: values.round, startTime: localInputToISO(values.start, values.timezone), endTime: localInputToISO(values.end, values.timezone), timezone: values.timezone, mode: values.mode,
            ...(values.mode === 'online' ? { meetingUrl: values.meetingUrl.trim() } : { location: values.location }), interviewers: values.interviewers, message: values.message, sendInvitation };
        try {
            if (item && editSnapshot) { const { applicationId: _application, sendInvitation: _send, ...update } = input; void _application; void _send; await actions.update.mutateAsync({ id: item.id, input: { ...update, version: editSnapshot.version } }); }
            else {
                const fingerprint = JSON.stringify(input);
                if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
                await actions.create.mutateAsync({ input, key: request.current.key });
            }
            toast({ title: item ? 'Đã cập nhật lịch phỏng vấn.' : sendInvitation ? 'Đã tạo lịch và gửi lời mời phỏng vấn.' : 'Đã lưu lịch nháp.' }); close();
        } catch { /* Retry identical payloads with the same key; edits get a new command. */ }
    }
    const submitBlocked = busy || needsReview || !item && (lockedApplicant ? !fixedEligible || editingApplicant.isFetching || editingApplicant.isError : applicants.isFetching || applicants.isError);
    const footer = confirm ? <><Button variant="outline" disabled={busy} onClick={() => { actions.create.reset(); setConfirm(null); }}><ArrowLeft size={16} />Kiểm tra lại</Button><Button disabled={submitBlocked} onClick={() => void save(confirm, true)}>{busy ? 'Đang gửi…' : 'Xác nhận gửi lời mời'}</Button></> : <><Button type="button" variant="outline" disabled={busy} onClick={event => { if (item) close(); else void form.handleSubmit(values => void save(values, false))(event); }}>{item ? 'Quay lại' : 'Lưu nháp'}</Button><Button type="submit" form={formId} disabled={submitBlocked}>{busy ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Gửi lời mời'}</Button></>;
    return <Modal open onOpenChange={open => { if (!open && !busy) close(); }}><ModalContent
        title={picker === 'job' ? 'Chọn vị trí tuyển dụng' : picker === 'applicant' ? 'Chọn ứng viên' : confirm ? 'Xác nhận gửi lời mời' : item ? 'Chỉnh sửa lịch phỏng vấn' : 'Đặt lịch phỏng vấn'}
        description={picker === 'applicant' ? selectedPosition?.title ?? 'Ứng viên đã qua sàng lọc của vị trí đang chọn.' : picker === 'job' ? 'Chọn vị trí bạn muốn đặt lịch phỏng vấn.' : confirm ? 'Kiểm tra lịch hẹn trước khi gửi đến ứng viên.' : 'Một lịch hẹn rõ ràng cho cuộc trò chuyện hiệu quả.'}
        className="iw-dialog iw-form-dialog iw-centered-booking" headerClassName="iw-form-header" bodyClassName={`iw-dialog-body${picker ? ' iw-picker-body' : ''}`} footer={picker ? undefined : footer} footerClassName="iw-form-footer">
        {picker ? <SchedulePicker key={picker} kind={picker} selected={picker === 'job' ? selectedJob : selectedApplication}
            options={picker === 'job' ? (jobs.data ?? []).map(job => {
                const counts = job.stats?.byStatus;
                const eligible = counts?.shortlisted !== undefined && counts?.interview_scheduled !== undefined ? counts.shortlisted + counts.interview_scheduled : undefined;
                return { id: job.id, title: job.title, avatarUrl: job.company.logoUrl, description: eligible === undefined ? undefined : `${eligible} ứng viên đủ điều kiện đặt lịch` };
            }) : (applicants.data ?? []).map(app => ({ id: app.id, title: app.fullName || 'Ứng viên', description: app.email, avatarUrl: app.avatarUrl }))}
            loading={picker === 'job' ? jobs.isFetching && !jobs.data : applicants.isFetching && !applicants.data} error={picker === 'job' ? jobs.error : applicants.error}
            retry={() => void (picker === 'job' ? jobs.refetch() : applicants.refetch())} back={() => returnToForm(picker)}
            choose={id => {
                if (picker === 'job') {
                    if (id !== selectedJob) { form.setValue('jobId', id, { shouldValidate: true, shouldDirty: true }); form.setValue('applicationId', '', { shouldDirty: true }); form.clearErrors('applicationId'); }
                } else form.setValue('applicationId', id, { shouldValidate: true, shouldDirty: true });
                returnToForm(picker);
            }} /> : confirm ? <div className="iw-confirm"><div className="iw-confirm-person"><ScheduleAvatar name={selectedApplicant?.fullName ?? item?.candidate?.fullName} src={selectedApplicant?.avatarUrl ?? editingApplicant.data?.avatarUrl} /><div><strong>{selectedApplicant?.fullName ?? item?.candidate?.fullName ?? 'Ứng viên đã chọn'}</strong><p>{jobs.data?.find(job => job.id === confirm.jobId)?.title ?? item?.jobTitle ?? lockedApplicant?.jobTitle}</p></div></div>
            <dl className="iw-confirm-summary"><div><dt>Vòng phỏng vấn</dt><dd>{confirm.round}</dd></div><div><dt>Thời gian</dt><dd>{dateLabel(localInputToISO(confirm.start, confirm.timezone), undefined, confirm.timezone)} · {timeLabel(localInputToISO(confirm.start, confirm.timezone), confirm.timezone)} – {timeLabel(localInputToISO(confirm.end, confirm.timezone), confirm.timezone)}</dd></div><div><dt>Múi giờ</dt><dd>{confirm.timezone}</dd></div><div><dt>Hình thức</dt><dd>{confirm.mode === 'online' ? 'Trực tuyến' : 'Trực tiếp'}</dd></div></dl>
            <div className="rounded-xl border border-border p-3 text-sm">
                <strong>Lời nhắn cho ứng viên</strong>
                <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{confirm.message}</p>
            </div>
            <p className="iw-info-note">Ứng viên sẽ nhận thông báo trên hệ thống. Email được xử lý theo cấu hình gửi thư của doanh nghiệp.</p>
            {error && <ScheduleError error={error} retry={item ? () => reload.mutate() : undefined} />}
            {lockedApplicant && editingApplicant.isError && <ScheduleError error={editingApplicant.error} retry={() => void editingApplicant.refetch()} />}
        </div> : <form id={formId} className="iw-form" noValidate onSubmit={event => void form.handleSubmit(values => {
            if (item) return void save(values, false);
            if (!values.message.trim()) {
                form.setError('message', { message: 'Nhập lời nhắn cho ứng viên trước khi gửi.' }, { shouldFocus: true });
                return;
            }
            setConfirm(values);
        })(event)}>
            <fieldset disabled={busy}>
                <div className="iw-form-section"><h3>Thông tin lịch hẹn</h3>
                    {item ? <div className="iw-selected-person"><ScheduleAvatar name={item.candidate?.fullName} src={editingApplicant.data?.avatarUrl} /><div><strong>{item.candidate?.fullName ?? 'Ứng viên'}</strong><p>{item.jobTitle ?? 'Vị trí tuyển dụng'}</p></div></div> : lockedApplicant ? <>
                        <div className="iw-form-grid iw-booking-identity">
                        <div className="iw-fixed-position"><span>Vị trí tuyển dụng</span><strong>{selectedApplicant?.jobTitle || lockedApplicant.jobTitle || 'Vị trí ứng tuyển của hồ sơ'}</strong></div>
                        <div><p className="iw-fixed-label">Ứng viên</p><div className="iw-selected-person"><ScheduleAvatar name={selectedApplicant?.fullName} src={selectedApplicant?.avatarUrl} /><div><strong>{selectedApplicant?.fullName || 'Ứng viên'}</strong><p>{selectedApplicant?.email}</p></div></div></div>
                        </div>
                        <p className="iw-info-note">Hồ sơ chỉ chuyển sang Đã lên lịch phỏng vấn sau khi tạo lịch và gửi lời mời thành công. Lưu nháp giữ nguyên trạng thái.</p>
                        {editingApplicant.isPending && <p role="status">Đang kiểm tra hồ sơ ứng viên…</p>}
                        {editingApplicant.isError && <ScheduleError error={editingApplicant.error} retry={() => void editingApplicant.refetch()} />}
                        {editingApplicant.isSuccess && !fixedEligible && <p className="iw-field-error" role="alert">Hồ sơ không còn ở trạng thái cho phép đặt lịch. Hãy đóng form và kiểm tra lại hồ sơ.</p>}
                    </> : <div className="iw-form-grid iw-booking-identity">
                        <div className="iw-choice-field"><label id="iw-job-label" htmlFor="iw-job">Vị trí tuyển dụng <span>*</span></label>
                            <Controller name="jobId" control={form.control} render={({ field }) => <button ref={field.ref} type="button" id="iw-job" className="iw-choice-card" data-selected={!!selectedJob} onBlur={field.onBlur} aria-label={selectedJob ? 'Đổi vị trí tuyển dụng' : 'Chọn vị trí tuyển dụng'} {...accessibility('jobId')} onClick={() => setPicker('job')}>
                                <CandidateAvatar name={selectedPosition?.company.name || selectedPosition?.title || "TalentAI"} src={selectedPosition?.company.logoUrl} className="iw-picker-avatar" /><span className="iw-picker-copy"><strong>{selectedPosition?.title ?? (selectedJob ? 'Vị trí đã chọn' : 'Chọn vị trí tuyển dụng')}</strong><small>{jobs.isPending ? 'Đang tải vị trí…' : jobs.isError ? 'Không thể tải vị trí. Bấm để thử lại.' : selectedJob ? 'Vị trí tuyển dụng đang đặt lịch' : 'Chọn vị trí để xem ứng viên đủ điều kiện'}</small></span>{selectedJob ? <span className="iw-choice-change">Đổi</span> : <ChevronRight size={18} aria-hidden="true" />}
                            </button>} />{fieldError('jobId')}
                        </div>
                        <div className="iw-choice-field"><label id="iw-applicant-label" htmlFor="iw-applicant">Ứng viên <span>*</span></label>
                            <Controller name="applicationId" control={form.control} render={({ field }) => <button ref={field.ref} type="button" id="iw-applicant" className="iw-choice-card" data-selected={!!selectedApplicant} disabled={!selectedJob || noApplicants} onBlur={field.onBlur} aria-label={selectedApplicant ? 'Đổi ứng viên' : 'Chọn ứng viên'} {...accessibility('applicationId')} onClick={() => setPicker('applicant')}>
                                {selectedApplicant ? <CandidateAvatar name={selectedApplicant.fullName ?? 'Ứng viên'} src={selectedApplicant.avatarUrl} className="iw-picker-avatar" /> : <Users size={21} className="iw-choice-icon" aria-hidden="true" />}<span className="iw-picker-copy"><strong>{!selectedJob ? 'Chọn vị trí tuyển dụng trước' : noApplicants ? 'Chưa có ứng viên đã qua sàng lọc cho vị trí này' : selectedApplicant?.fullName || 'Chọn ứng viên'}</strong>{selectedJob && !noApplicants && <small>{applicants.isPending ? 'Đang tải ứng viên…' : applicants.isError ? 'Không thể tải ứng viên. Bấm để thử lại.' : selectedApplicant?.email || 'Chỉ hiển thị ứng viên đã qua sàng lọc'}</small>}</span>{selectedApplicant ? <span className="iw-choice-change">Đổi</span> : selectedJob && !noApplicants && <ChevronRight size={18} aria-hidden="true" />}
                            </button>} />{fieldError('applicationId')}
                        </div>
                    </div>}
                    <label htmlFor="iw-round">Tên vòng phỏng vấn <span>*</span><Input id="iw-round" placeholder="VD: Vòng 2 · Phỏng vấn kỹ thuật chuyên sâu" maxLength={200} {...form.register('round')} {...accessibility('round')} />{fieldError('round')}</label>
                </div>
                <div className="iw-form-section"><h3>Thời gian & địa điểm</h3>
                    <div className="iw-form-grid">{(['start', 'end'] as const).map(name => <Controller key={name} name={name} control={form.control} render={({ field }) => <ScheduleDateTimeField id={`iw-${name}`} label={name === 'start' ? 'Bắt đầu' : 'Kết thúc'} value={field.value} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} invalid={!!errors[name]} describedBy={errors[name] ? `iw-error-${name}` : undefined} error={errors[name]?.message} />} />)}</div>
                    <div className="iw-form-grid iw-booking-options">
                    <label htmlFor="iw-timezone"><span className="iw-label-icon">Múi giờ</span><select id="iw-timezone" {...form.register('timezone')}>{[INTERVIEW_TIMEZONE, 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'UTC'].map(zone => <option value={zone} key={zone}>{zone}{zone === INTERVIEW_TIMEZONE ? ' (GMT+7)' : ''}</option>)}</select>{fieldError('timezone')}</label>
                    <div className="iw-booking-mode"><span>Hình thức phỏng vấn</span><Controller name="mode" control={form.control} render={({ field }) => <div className="iw-mode-selector" role="group" aria-label="Hình thức phỏng vấn"><button type="button" aria-pressed={field.value === 'online'} onClick={() => field.onChange('online')}><Video size={17} />Trực tuyến</button><button type="button" aria-pressed={field.value === 'offline'} onClick={() => field.onChange('offline')}><MapPin size={17} />Trực tiếp</button></div>} /></div>
                    </div>
                    {mode === 'online' ? <label htmlFor="iw-meeting">Liên kết cuộc họp <span>*</span><Input id="iw-meeting" placeholder="https://meet.google.com/…" {...form.register('meetingUrl')} {...accessibility('meetingUrl')} />{fieldError('meetingUrl')}<small>Thêm liên kết Google Meet, Zoom, Teams hoặc nền tảng doanh nghiệp sử dụng.</small></label> : <label htmlFor="iw-location">Địa điểm phỏng vấn <span>*</span><Input id="iw-location" placeholder="Tên phòng họp, địa chỉ văn phòng…" maxLength={1000} {...form.register('location')} {...accessibility('location')} />{fieldError('location')}</label>}
                    {item && item.invitationStatus !== 'draft' && <p className="iw-info-note">Đổi thời gian, vòng hoặc địa điểm sẽ yêu cầu ứng viên xác nhận lại lời mời.</p>}
                </div>
                <div className="iw-form-section">
                    <label htmlFor="iw-message">Lời nhắn cho ứng viên {item && item.invitationStatus !== 'draft' ? <small>Không bắt buộc</small> : <small>Bắt buộc khi gửi</small>}<Textarea id="iw-message" placeholder="Hướng dẫn tham gia, nội dung cần chuẩn bị…" rows={3} maxLength={3000} {...form.register('message')} {...accessibility('message')} />{fieldError('message')}</label>
                </div>
            </fieldset>
            {error && <ScheduleError error={error} />}
            {needsReview && <div className="iw-version-review"><p>Lịch vừa thay đổi. Tải lịch mới nhất và kiểm tra trước khi lưu; nội dung đang nhập vẫn được giữ.</p><Button type="button" variant="outline" disabled={busy} onClick={() => reload.mutate()}>{reload.isPending ? 'Đang tải lịch…' : 'Tải lịch mới nhất'}</Button>{reviewSnapshot && <><p>{dateLabel(reviewSnapshot.startTime)} · {timeLabel(reviewSnapshot.startTime)}–{timeLabel(reviewSnapshot.endTime)}</p><Button type="button" variant="outline" onClick={() => { setEditSnapshot(reviewSnapshot); setReviewSnapshot(undefined); actions.update.reset(); reload.reset(); }}>Tôi đã kiểm tra lịch mới</Button></>}</div>}
        </form>}
    </ModalContent></Modal>;
}
