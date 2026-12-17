"use client";
import { ApplicantStatusReview, type StatusChange } from "./applicant-status-review";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Copy, Download, Eye, FileText, Info, Mail, MapPin, Phone, UserRound } from "lucide-react";
import { Button, Select, useToast } from "@/components/ui";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { CandidateAvatar } from '@/components/shared/candidate-avatar';
import { toRecruiterJobView, useRecruiterJob } from "@/features/jobs";
import { formatDate, formatMonthYear, formatProfilePeriod } from "@/lib/utils";
import { JOB_APPLICANT_TRANSITIONS } from "@/lib/api/job-applicant-transitions";
import { useJobApplicant, useJobApplicantResume } from "../../hooks/use-recruiter-applications";
import { useJobPipelineMove } from "../../hooks/use-job-pipeline";
import { JOB_APPLICANT_STATUS_LABELS, jobApplicantStatusError } from "../../job-applicant-messages";
import type { JobApplicant } from "../../types";
import { JobApplicantCvDialog } from "./job-applicant-cv-dialog";
import { ApplicationMatchPanel } from "@/features/matching";
import { ApplicantTimelineEntry } from "./applicant-timeline-entry";
import { ApplicantInterviewDialog } from './applicant-interview-dialog';
import { ApplicantInterviewAccess } from '@/features/interviews';
import { ApplicantChat } from '@/features/chat';
import "./candidate-detail.css";
import "./job-applicant-detail.css";

const stages = ["Đã nhận hồ sơ", "Sơ tuyển", "Phỏng vấn", "Tuyển dụng / Từ chối"] as const;
const stageByStatus = { submitted: 0, reviewing: 1, shortlisted: 1, interview_scheduled: 2, offered: 3, hired: 3, rejected: 3, withdrawn: 3 } as const;
const stageStatuses: readonly (readonly JobApplicant["status"][])[] = [["submitted"], ["reviewing", "shortlisted"], ["interview_scheduled"], ["offered"]];

function ContactField({ icon, label, value, copy }: { icon: ReactNode; label: string; value?: string; copy?: () => void }) {
    return <div className={copy ? "job-applicant-contact-highlight" : ""}>
        <span className="job-applicant-field-icon">{icon}</span>
        <div><dt>{label}</dt><dd>{value || <em>Chưa cập nhật</em>}</dd></div>
        {copy && <button type="button" className="job-applicant-copy" onClick={copy} aria-label={`Sao chép ${label.toLocaleLowerCase("vi")}`}><Copy size={13} aria-hidden="true" /></button>}
    </div>;
}

function JobSummaryPanel({ jobId, title }: { jobId: string; title?: string }) {
    const query = useRecruiterJob(jobId);
    const job = query.data ? toRecruiterJobView(query.data) : undefined;
    return <section className="candidate-detail-panel job-applicant-job-panel">
        <h2>Vị trí ứng tuyển</h2>
        <div className="job-applicant-job-heading"><span className="job-applicant-job-icon"><BriefcaseBusiness size={20} aria-hidden="true" /></span><div><strong>{title || job?.title || "Chưa cập nhật vị trí"}</strong><small>{query.data?.company.name}</small></div></div>
        {query.isPending ? <p className="job-applicant-empty" role="status">Đang tải tin tuyển dụng…</p> : query.isError ? <p className="job-applicant-empty">Không tải được thông tin tin tuyển dụng.</p> : <>
            {job?.location && <p className="job-applicant-job-fact"><MapPin size={15} aria-hidden="true" />{job.location}</p>}
            {job?.salary && <p className="job-applicant-job-salary">{job.salary === "negotiable" ? "Thỏa thuận" : job.salary}</p>}
        </>}
        <Link href={`/recruiter/jobs/${jobId}`} className="job-applicant-job-link">Xem chi tiết tin</Link>
    </section>;
}

function ApplicantContent({ id }: { id: string }) {
    const query = useJobApplicant(id);
    const jobId = query.data?.jobId ?? "";
    const move = useJobPipelineMove(jobId);
    const download = useJobApplicantResume(id, false);
    const { toast } = useToast();
    const [viewCv, setViewCv] = useState(false);
    const [change, setChange] = useState<StatusChange | null>(null);
    const [booking, setBooking] = useState(false);
    async function copy(value: string, label: string) {
        try { await navigator.clipboard.writeText(value); toast({ title: `Đã sao chép ${label}.` }); }
        catch { toast({ title: "Không thể sao chép. Vui lòng thử lại.", variant: "error" }); }
    }
    async function downloadCv() {
        if (download.isFetching) return;
        const result = await download.refetch();
        if (result.error || !result.data || !(/^https:\/\//i.test(result.data.url) || /^\/(?!\/)/.test(result.data.url))) {
            toast({ title: "Không thể tải CV. Vui lòng thử lại.", variant: "error" });
            return;
        }
        const link = document.createElement("a");
        link.href = result.data.url;
        link.download = query.data?.resumeFileName || "candidate-cv";
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.click();
    }
    if (query.isPending) return <div className="candidate-detail-skeleton" aria-busy="true"><span /><span /><span /></div>;
    if (query.isError) return <section className="candidate-detail-error" role="alert"><PageTitle>Không thể tải hồ sơ ứng viên</PageTitle><PageDescription>Hồ sơ không tồn tại, không thuộc công ty hoặc dịch vụ chưa sẵn sàng.</PageDescription><Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button><Link href="/recruiter/candidates">Quay lại danh sách ứng viên</Link></section>;
    const item = query.data;
    const snapshot = item.applicantSnapshot;
    const name = item.fullName || "Ứng viên chưa cập nhật tên";
    const targets = JOB_APPLICANT_TRANSITIONS[item.status];
    const stageIndex = stageByStatus[item.status];
    const hasStepAction = stageStatuses.some((statuses, index) => index !== stageIndex && targets.some(status => statuses.includes(status)));
    const update = (status: JobApplicant["status"]) => {
        if (status === 'interview_scheduled' && targets.includes(status)) { setBooking(true); return; }
        if (!move.isPending && targets.includes(status)) setChange({ applicant: item, status });
    };
    const pdf = item.resumeContentType === "application/pdf" || /\.pdf$/i.test(item.resumeFileName ?? "");
    return <div className="candidate-detail-page job-applicant-detail">
        <Link href={`/recruiter/candidates?jobId=${item.jobId}`} className="candidate-detail-back"><ArrowLeft size={16} aria-hidden="true" />Quay lại danh sách ứng viên</Link>
        <div className="candidate-detail-grid">
            <aside className="candidate-personal-panel candidate-detail-panel">
                <div className="candidate-personal-intro">
                    <CandidateAvatar className="candidate-detail-avatar" name={name} src={item.avatarUrl} />
                    <h1>{name}</h1>
                    <span className={`candidate-status status-${item.status}`}><span />{JOB_APPLICANT_STATUS_LABELS[item.status]}</span>
                    <div className="job-applicant-headline"><BriefcaseBusiness size={14} aria-hidden="true" />{item.headline || <em>Chưa cập nhật chức danh hiện tại</em>}</div>
                </div>
                <div className="job-applicant-intro-meta"><CalendarDays size={14} aria-hidden="true" />Đã ứng tuyển ngày <strong>{formatDate(item.appliedAt)}</strong></div>
                <div className="job-applicant-quick-actions"><Button onClick={() => setViewCv(true)}><FileText size={16} aria-hidden="true" />Xem CV</Button><Button variant="outline" size="icon" aria-label="Tải CV" loading={download.isFetching} onClick={() => void downloadCv()}><Download size={16} aria-hidden="true" /></Button></div>
                {['shortlisted', 'interview_scheduled'].includes(item.status) && <Button variant="outline" className="mt-3 w-full" onClick={() => setBooking(true)}><CalendarDays size={16} aria-hidden="true" />Đặt lịch phỏng vấn</Button>}
                <ApplicantChat candidateId={item.applicantId} applicationId={item.id} name={name} job={item.jobTitle ?? ""} status={item.status} />
                <ApplicantInterviewAccess applicationId={item.id} />
                <section className="candidate-resume-section"><h2>Thông tin cá nhân</h2><dl className="job-applicant-personal-fields">
                    <ContactField icon={<UserRound size={16} aria-hidden="true" />} label="Giới tính" />
                    <ContactField icon={<CalendarDays size={16} aria-hidden="true" />} label="Ngày sinh" />
                    <ContactField icon={<Mail size={16} aria-hidden="true" />} label="Địa chỉ Email" value={item.email} copy={item.email ? () => void copy(item.email!, "email") : undefined} />
                    <ContactField icon={<Phone size={16} aria-hidden="true" />} label="Số điện thoại" value={item.phone} copy={item.phone ? () => void copy(item.phone!, "số điện thoại") : undefined} />
                    <ContactField icon={<MapPin size={16} aria-hidden="true" />} label="Địa chỉ" />
                </dl></section>
                <section className="candidate-resume-section"><h2>Liên kết mạng xã hội</h2><p className="job-applicant-personal-empty">Chưa cập nhật</p></section>
                <section className="candidate-resume-section"><h2>Ngôn ngữ</h2><p className="job-applicant-personal-empty">Chưa cập nhật</p></section>
            </aside>
            <div className="candidate-detail-center">
                <section className="candidate-detail-panel candidate-pipeline">
                    <div className="candidate-panel-title"><h2>Tiến trình tuyển dụng</h2>{hasStepAction && <span className="job-applicant-stage-hint">Nhấn vào bước khả dụng để chuyển giai đoạn</span>}</div>
                    <ol>{stages.map((stage, index) => {
                        const target = targets.find(status => stageStatuses[index].includes(status));
                        return <li key={stage} aria-current={stageIndex === index ? "step" : undefined} className={stageIndex > index ? "completed-stage" : ""}><button type="button" disabled={!target || move.isPending || stageIndex === index} onClick={() => target && update(target)} title={stage}>{stage}</button></li>;
                    })}</ol>
                    <div className="job-applicant-stage-controls"><p className="candidate-current-round">Trạng thái hiện tại: <strong>{JOB_APPLICANT_STATUS_LABELS[item.status]}</strong></p>
                    <Select aria-label="Chuyển trạng thái hồ sơ" value={item.status} disabled={move.isPending || targets.length === 0} options={[{ value: item.status, label: JOB_APPLICANT_STATUS_LABELS[item.status], disabled: true }, ...targets.map(status => ({ value: status, label: JOB_APPLICANT_STATUS_LABELS[status] }))]} onValueChange={value => { const status = targets.find(target => target === value); if (status) update(status); }} />
                    </div>
                    {move.isSuccess && <ActionFeedback title="Đã cập nhật trạng thái hồ sơ." />}
                    {move.isError && <ActionFeedback variant="error" title={jobApplicantStatusError(move.error)} />}
                </section>
                <article className="candidate-detail-panel job-applicant-profile">
                    <section className="candidate-resume-section"><h2>Tổng quan</h2>{item.coverLetter ? <p>{item.coverLetter}</p> : <div className="job-applicant-empty-summary"><Info size={15} aria-hidden="true" /><em>Ứng viên chưa thêm phần giới thiệu tổng quan.</em></div>}</section>
                    <section className="candidate-resume-section"><div className="job-applicant-section-heading"><h2>Kinh nghiệm làm việc</h2>{Boolean(snapshot?.experiences?.length) && <span>{snapshot!.experiences!.length} kinh nghiệm</span>}</div>{snapshot?.experiences?.length ? <ol className="job-applicant-timeline">{snapshot.experiences.map((experience, index) => <ApplicantTimelineEntry key={experience.id ?? index} title={experience.title || "Vị trí chưa cập nhật"} subtitle={[experience.company, experience.location].filter(Boolean).join(" · ")} period={formatProfilePeriod(experience.startDate, experience.endDate, experience.current)} current={experience.current} description={experience.description} />)}</ol> : <p className="job-applicant-personal-empty">Chưa cập nhật kinh nghiệm làm việc.</p>}</section>
                    <section className="candidate-resume-section"><h2>Học vấn</h2>{snapshot?.educations?.length ? <ol className="job-applicant-timeline">{snapshot.educations.map((education, index) => <ApplicantTimelineEntry key={education.id ?? index} title={education.school || "Trường chưa cập nhật"} subtitle={[education.degree, education.fieldOfStudy].filter(Boolean).join(" · ")} period={formatProfilePeriod(education.startDate, education.endDate, education.isStudying)} current={education.isStudying} description={education.description} />)}</ol> : <p className="job-applicant-personal-empty">Chưa cập nhật học vấn.</p>}</section>
                    <section className="candidate-resume-section"><h2>Kỹ năng chuyên môn</h2>{snapshot?.skills?.length ? <ul className="job-applicant-skill-list">{snapshot.skills.map((skill, index) => <li key={`${skill}-${index}`}>{skill}</li>)}</ul> : <p className="job-applicant-personal-empty">Chưa cập nhật kỹ năng.</p>}</section>
                    <section className="candidate-resume-section"><h2>Chứng chỉ</h2>{snapshot?.certificates?.length ? <ol className="job-applicant-timeline">{snapshot.certificates.map((certificate, index) => <ApplicantTimelineEntry key={certificate.id ?? index} title={certificate.name || "Chứng chỉ chưa cập nhật"} subtitle={certificate.issuer} period={certificate.expiresAt ? formatProfilePeriod(certificate.issuedAt, certificate.expiresAt) : certificate.issuedAt ? "Cấp tháng " + (formatMonthYear(certificate.issuedAt.slice(0, 7)) || "Chưa cập nhật") : undefined} />)}</ol> : <p className="job-applicant-personal-empty">Chưa cập nhật chứng chỉ.</p>}</section>
                </article>
            </div>
            <aside className="candidate-detail-right">
                <ApplicationMatchPanel applicationId={item.id} variant="summary" />
                <JobSummaryPanel jobId={item.jobId} title={item.jobTitle} />
                <section className="candidate-detail-panel job-applicant-attachment-panel">
                    <div className="job-applicant-section-heading"><h2>Tệp đính kèm</h2><span>1 tệp</span></div>
                    <div className="job-applicant-file-row"><span className={`job-applicant-file-badge ${pdf ? "is-pdf" : ""}`}>{pdf ? "PDF" : "CV"}</span><span className="job-applicant-file-name" title={item.resumeFileName || "Hồ sơ / CV"}>{item.resumeFileName || "Hồ sơ / CV"}</span><button type="button" aria-label="Xem tệp CV" onClick={() => setViewCv(true)}><Eye size={15} aria-hidden="true" /></button><button type="button" aria-label="Tải tệp CV" disabled={download.isFetching} onClick={() => void downloadCv()}><Download size={15} aria-hidden="true" /></button></div>
                </section>
            </aside>
        </div>
        {viewCv && <JobApplicantCvDialog item={item} onClose={() => setViewCv(false)} />}
        {change && <ApplicantStatusReview change={change} current={item} disabled={move.isPending}
            onClose={() => setChange(null)} onConfirm={note => {
                setChange(null);
                move.mutate({ id: item.id, values: { status: change.status, version: change.applicant.version, note } });
            }} />}
        {booking && <ApplicantInterviewDialog applicant={item} close={() => setBooking(false)} />}
    </div>;
}

export function JobApplicantDetail({ id }: { id: string }) {
    return <ApplicantContent id={id} />;
}
