"use client";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import {
    ChevronLeft,
    ChevronRight,
    FileText,
    LayoutGrid,
    Kanban,
    MessagesSquare,
    RotateCcw,
    SlidersHorizontal,
    Sparkles,
    Users,
} from "lucide-react";
import { Alert, Button, Checkbox, Select } from "@/components/ui";
import { CandidateAvatar } from '@/components/shared/candidate-avatar';
import { useRecruiterJobs } from "@/features/jobs";
import { ApiError } from "@/lib/api/errors";
import { formatDate } from "@/lib/utils";
import { jobApplicantQuerySchema } from "@/lib/api/job-applicant-schemas";
import { useSession } from "@/features/auth";
import { BulkMessageDialog, groupRecipients, type SelectedApplication } from "@/features/chat";
import { MAX_BULK_APPLICATIONS } from "@/lib/api/chat-schemas";
import { useAllJobApplicants } from "../../hooks/use-all-job-applicants";
import { useJobApplicants } from "../../hooks/use-recruiter-applications";
import {
    JOB_APPLICANT_STATUS_LABELS,
    JOB_EMPLOYMENT_LABELS,
} from "../../job-applicant-messages";
import { JobApplicantCvDialog } from "./job-applicant-cv-dialog";
import type { JobApplicant } from "../../types";
import { useApplicationMatches, type RecruiterMatchResult } from "@/features/matching";
import { AiMatchingUpgradeDialog, useAiMatchingAccess } from "@/features/recruiter-services";
import "./recruiter-candidates.css";
import "./job-applicants.css";

function ApplicantIdentity({ item }: { item: JobApplicant }) {
    const name = item.fullName || "Chưa cập nhật tên";
    const employment = item.employmentType && JOB_EMPLOYMENT_LABELS[item.employmentType];
    return (
        <div className="candidate-identity">
            <CandidateAvatar className="candidate-avatar" name={name} src={item.avatarUrl} />
            <div>
                <div className="job-applicant-name-row">
                    <h2>{name}</h2>
                    <span className={`candidate-status status-${item.status}`}>
                        <span />
                        {JOB_APPLICANT_STATUS_LABELS[item.status]}
                    </span>
                </div>
                <p>{item.email || item.headline || "Chưa cung cấp email"}</p>
                {employment && <span className="job-applicant-employment"><span />{employment}</span>}
            </div>
        </div>
    );
}

function ApplicantCard({
    item,
    jobTitle,
    onViewCv,
    match,
    matchLoading,
    matchError,
    showMatch, selected, atLimit, onSelect,
}: {
    selected: boolean; atLimit: boolean; onSelect: (checked: boolean) => void;
    item: JobApplicant;
    jobTitle?: string;
    onViewCv: (item: JobApplicant) => void;
    match?: RecruiterMatchResult;
    matchLoading: boolean;
    matchError: boolean;
    showMatch: boolean;
}) {
    return (
        <article className="job-applicant-card" data-selected={selected}>
            <Checkbox className="absolute top-3 right-2 z-[2] p-2"
                aria-label={`Chọn hồ sơ ${item.fullName || item.id} · ${item.jobTitle || jobTitle || item.id}`}
                checked={selected} disabled={item.status === "withdrawn" || (!selected && atLimit)}
                title={item.status === "withdrawn" ? "Không thể nhắn tin qua hồ sơ đã rút" : undefined}
                onCheckedChange={onSelect} />
            <Link
                href={`/recruiter/candidates/${item.id}?from=job`}
                prefetch={false}
                className="job-applicant-card-link"
                aria-label={`Xem chi tiết ứng viên ${item.fullName || "chưa cập nhật tên"}`}
            >
                <span className="sr-only">Xem chi tiết ứng viên</span>
            </Link>
            <div className="job-applicant-card-intro">
                <ApplicantIdentity item={item} />
                {showMatch && <span className="job-applicant-ai-score">Gợi ý từ AI · {matchLoading ? "Đang tải điểm…" : matchError ? 'Không tải được điểm' : match?.status === 'SCORED' && match.score !== null ? `${Math.round(match.score)}% phù hợp` : 'Chưa có điểm'}</span>}
            </div>
            <dl className="job-applicant-card-info">
                <div>
                    <dt>Vị trí ứng tuyển</dt>
                    <dd className="job-applicant-position-name">
                        {item.jobTitle || jobTitle || "Chưa cung cấp vị trí"}
                    </dd>
                </div>
                <div>
                    <dt>Mã hồ sơ</dt>
                    <dd title={item.id} className="job-applicant-reference">
                        {item.id.slice(-8)}
                    </dd>
                </div>
                <div>
                    <dt>Ngày nộp CV</dt>
                    <dd>{formatDate(item.appliedAt)}</dd>
                </div>
                <div>
                    <dt>CV đính kèm</dt>
                    <dd>
                        <button
                            type="button"
                            className="job-applicant-view-cv"
                            onClick={() => onViewCv(item)}
                        >
                            <FileText size={17} aria-hidden="true" />
                            Xem CV
                        </button>
                    </dd>
                </div>
            </dl>
        </article>
    );
}

export function RecruiterCandidates() {
    const router = useRouter();
    const params = useSearchParams();
    const { user } = useSession();
    const allJobs = params.get("jobId") === "all";
    const jobId = allJobs ? "" : params.get("jobId") ?? "";
    const [selection, setSelected] = useState<SelectedApplication[]>([]);
    const [draft, setDraft] = useState<SelectedApplication[] | null>(null);
    const status = params.get("status") ?? "";
    const parsed = jobApplicantQuerySchema.safeParse({
        status: status || undefined,
        page: params.get("page") ?? 1,
        pageSize: 9,
    });
    const valid =
        parsed.success && (!jobId || z.uuid().safeParse(jobId).success);
    const query = parsed.success ? parsed.data : { page: 1, pageSize: 9 };
    const [requireJob, setRequireJob] = useState(false);
    const [jobPage, setJobPage] = useState(1);
    const [activeCv, setActiveCv] = useState<JobApplicant | null>(null);
    const aiAccess = useAiMatchingAccess();
    const [upgradeOpen, setUpgradeOpen] = useState(false);
    const [accessError, setAccessError] = useState(false);
    const jobs = useRecruiterJobs({ page: jobPage, pageSize: 100 });
    useEffect(() => {
        if (allJobs || jobId || !jobs.isSuccess || !jobs.data.items.length) return;
        const next = new URLSearchParams(params);
        next.set("jobId", jobs.data.items[0].id);
        router.replace(`/recruiter/candidates?${next}`, { scroll: false });
    }, [allJobs, jobId, jobs.isSuccess, jobs.data, params, router]);
    const applications = useJobApplicants(jobId, query, valid);
    const across = useAllJobApplicants(allJobs && valid, parsed.data?.status);
    const data = applications.data;
    const listing = allJobs ? across : applications;
    const rows = allJobs ? [...new Map(across.data?.pages.flatMap(page =>
        page.items.map(app => [app.id, app] as const))).values()] : data?.items ?? [];
    const eligible = rows.filter(item => item.status !== "withdrawn");
    const withdrawn = new Set(rows.filter(item => item.status === "withdrawn").map(item => item.id));
    const selected = selection.filter(item => !withdrawn.has(item.id));
    const selectedIds = new Set(selected.map(item => item.id));
    const checked = eligible.length > 0 && eligible.every(item => selectedIds.has(item.id));
    const recipients = groupRecipients(selected);
    const available = MAX_BULK_APPLICATIONS - selected.length;
    function toggle(items: JobApplicant[], include: boolean) {
        const changed = new Set(items.map(item => item.id));
        if (!include) return setSelected(selected.filter(item => !changed.has(item.id)));
        const additions = items.filter(item => item.status !== "withdrawn" && !selectedIds.has(item.id))
            .slice(0, available).map(({ id, applicantId, fullName, jobTitle, status }) =>
                ({ id, applicantId, fullName, jobTitle, status }));
        setSelected([...selected, ...additions]);
    }
    const matches = useApplicationMatches(jobId, data?.items.map(item => item.id) ?? [], aiAccess.allowed);
    const page = query.page;
    const total = data?.meta.totalItems ?? 0;
    const items = jobs.data?.items ?? [];
    const selectedJobTitle =
        items.find((job) => job.id === jobId)?.title ||
        data?.items[0]?.jobTitle;
    const jobOptions = [
        { value: "all", label: "Tất cả tin tuyển dụng" },
        ...items.map((job) => ({ value: job.id, label: job.title })),
    ];
    if (jobId && !items.some((job) => job.id === jobId))
        jobOptions.push({
            value: jobId,
            label: data?.items[0]?.jobTitle || "Tin tuyển dụng đang chọn",
        });
    function update(values: Record<string, string>) {
        const next = new URLSearchParams(params);
        for (const [key, value] of Object.entries(values)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        router.push(`/recruiter/candidates${next.size ? `?${next}` : ""}`, {
            scroll: false,
        });
    }
    const error =
        applications.error instanceof ApiError &&
        applications.error.status === 404
            ? "Tin tuyển dụng không tồn tại hoặc không thuộc công ty của bạn."
            : applications.error instanceof ApiError &&
                applications.error.status === 403
              ? "Bạn không có quyền xem ứng viên của tin này."
              : "Không tải được danh sách ứng viên. Vui lòng thử lại.";

    return (
        <div className="candidates-page job-applicants-page">
            <header className="candidates-page-heading">
                <div>
                    <PageTitle>Ứng viên</PageTitle>
                    <PageDescription>
                        Theo dõi hồ sơ và tìm ứng viên phù hợp cho từng vị trí.
                    </PageDescription>
                </div>
            </header>
            <section
                className="job-applicants-filter"
                aria-label="Lọc ứng viên"
            >
                <div className="job-applicants-filter-title">
                    <SlidersHorizontal size={16} aria-hidden="true" />
                    <span>Bộ lọc hồ sơ</span>
                </div>
                <div className="job-applicants-filter-fields">
                    <div className="job-applicants-field">
                        <span>Tin tuyển dụng</span>
                        <Select
                            aria-label="Tin tuyển dụng"
                            aria-invalid={requireJob && !jobId}
                            aria-describedby={requireJob && !jobId ? 'applicants-job-error' : undefined}
                            placeholder="Chọn tin tuyển dụng"
                            value={allJobs ? "all" : jobId}
                            options={jobOptions}
                            disabled={jobs.isPending}
                            onValueChange={(value) =>
                                update({ jobId: value ?? "", page: "" })
                            }
                        />
                        {requireJob && !jobId && <p id="applicants-job-error" role="alert">Vui lòng chọn tin tuyển dụng trước khi mở bảng theo dõi.</p>}
                    </div>
                    <div className="job-applicants-field">
                        <span>Trạng thái hồ sơ</span>
                        <Select
                            aria-label="Trạng thái hồ sơ"
                            placeholder="Tất cả trạng thái"
                            value={status}
                            options={[
                                { value: "", label: "Tất cả trạng thái" },
                                ...Object.entries(
                                    JOB_APPLICANT_STATUS_LABELS,
                                ).map(([value, label]) => ({ value, label })),
                            ]}
                            disabled={!jobId && !allJobs}
                            onValueChange={(value) =>
                                update({ status: value ?? "", page: "" })
                            }
                        />
                    </div>
                    <Button
                        className="job-applicants-reset"
                        variant="ghost"
                        disabled={!status}
                        onClick={() => update({ status: "", page: "" })}
                    >
                        <RotateCcw size={15} aria-hidden="true" />
                        Xóa lọc trạng thái
                    </Button>
                </div>
                {(jobs.data?.meta.totalPages ?? 0) > 1 && (
                    <div className="candidates-filter-row">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={jobPage <= 1 || jobs.isFetching}
                            onClick={() => setJobPage((value) => value - 1)}
                        >
                            Tin trang trước
                        </Button>
                        <span>
                            Danh mục tin: trang {jobPage}/
                            {jobs.data?.meta.totalPages}
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={
                                jobPage >= (jobs.data?.meta.totalPages ?? 0) ||
                                jobs.isFetching
                            }
                            onClick={() => setJobPage((value) => value + 1)}
                        >
                            Tin trang sau
                        </Button>
                    </div>
                )}
                {jobs.isError && (
                    <Alert
                        variant="error"
                        title="Không tải được danh sách tin tuyển dụng"
                    >
                        <Button
                            variant="outline"
                            onClick={() => void jobs.refetch()}
                        >
                            Thử lại
                        </Button>
                    </Alert>
                )}
            </section>
            <div className="job-applicants-results-heading">
                <div>
                    <span className="job-applicants-heading-icon">
                        <Users size={18} aria-hidden="true" />
                    </span>
                    <h2>
                        Hồ sơ ứng tuyển
                        {jobId && selectedJobTitle && (
                            <span className="job-applicants-job-title">
                                {" "}
                                · {selectedJobTitle}
                            </span>
                        )}
                    </h2>
                    {jobId && (
                        <span className="job-applicants-count">
                            {applications.isFetching ? "…" : total}
                        </span>
                    )}
                </div>
                <div className="job-applicants-heading-actions">
                {jobId && valid && <Button variant="outline" className="job-applicants-ai-link" loading={aiAccess.isPending} onClick={() => {
                    if (aiAccess.isError) { setAccessError(true); return; }
                    if (aiAccess.allowed) router.push(`/recruiter/candidates/ai?jobId=${encodeURIComponent(jobId)}`);
                    else setUpgradeOpen(true);
                }}><Sparkles size={17} aria-hidden="true" />Bảng xếp hạng AI</Button>}
                <div
                    className="candidate-view-toggle"
                    aria-label="Kiểu hiển thị"
                >
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            if (!jobId || !valid) {
                                setRequireJob(true);
                                document.querySelector<HTMLElement>('[aria-label="Tin tuyển dụng"]')?.focus();
                                return;
                            }
                            router.push(`/recruiter/candidates/pipeline?jobId=${jobId}`);
                        }}
                    >
                        <Kanban size={15} aria-hidden="true" />
                        Bảng theo dõi
                    </Button>
                    <Button
                        size="sm"
                        variant="secondary"
                        aria-pressed="true"
                    >
                        <LayoutGrid size={15} aria-hidden="true" />
                        Dạng thẻ
                    </Button>
                </div>
                </div>
            </div>
            {(rows.length > 0 || selected.length > 0) && <div className="applicant-bulk-bar">
                <Checkbox label="Chọn tất cả đang hiển thị" checked={checked}
                    ref={node => { if (node) node.indeterminate = !checked && eligible.some(item => selectedIds.has(item.id)); }}
                    disabled={!eligible.length || (!checked && !available)} onCheckedChange={value => toggle(eligible, value)} />
                <div className="flex-1 text-sm" aria-live="polite">
                    <p>Đã chọn <strong>{selected.length}</strong> hồ sơ ứng tuyển · Người nhận thực tế <strong>{recipients.size}</strong> ứng viên</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {!available ? "Đã chọn tối đa 50 hồ sơ." : "Tối đa 50 hồ sơ. Giữ lựa chọn khi chuyển trang hoặc đổi tin."}
                        {rows.length > eligible.length && " Không thể chọn hồ sơ đã rút."}
                    </p>
                </div>
                {!!selected.length && <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Bỏ chọn tất cả</Button>}
                <Button size="sm" disabled={!recipients.size} onClick={() => setDraft(selected)}>
                    <MessagesSquare size={16} />Gửi tin nhắn
                </Button>
            </div>}
            {draft && user && <BulkMessageDialog userId={user.id} applications={draft} onClose={completed => {
                setDraft(null);
                if (completed) setSelected([]);
            }} />}
            {!valid ? (
                <Alert
                    variant="error"
                    title="Mã tin hoặc bộ lọc không hợp lệ"
                />
            ) : !jobId && !allJobs ? (
                <section className="candidate-empty">
                    <h2>Chọn tin tuyển dụng để xem ứng viên</h2>
                    <p>Chỉ hiển thị hồ sơ đã ứng tuyển vào tin bạn chọn.</p>
                </section>
            ) : listing.isError && !rows.length ? (
                <section className="candidate-empty" role="alert">
                    <h2>{error}</h2>
                    <Button
                        variant="outline"
                        onClick={() => void listing.refetch()}
                    >
                        Thử lại
                    </Button>
                </section>
            ) : listing.isPending ? (
                <div
                    className="candidate-card-grid candidate-skeleton"
                    aria-label="Đang tải ứng viên"
                    aria-busy="true"
                >
                    {Array.from({ length: 3 }, (_, index) => (
                        <span key={index} />
                    ))}
                </div>
            ) : !rows.length ? (
                <section className="candidate-empty">
                    <h2>{allJobs && across.hasNextPage ? "Chưa thấy hồ sơ trong các tin đã tải" : "Chưa có ứng viên ứng tuyển"}</h2>
                    <p>
                        {status
                            ? "Thử chọn trạng thái khác để xem thêm hồ sơ."
                            : allJobs ? "Hồ sơ của các tin tuyển dụng sẽ xuất hiện tại đây." : "Các hồ sơ gửi vào tin này sẽ xuất hiện tại đây."}
                    </p>
                </section>
            ) : (
                <section
                    aria-label="Danh sách ứng viên"
                    className="job-applicants-results"
                >
                    {aiAccess.allowed && matches.isError && <Alert variant="error" title="Không tải được điểm AI"><Button variant="outline" onClick={() => void matches.refetch()}>Thử lại</Button></Alert>}
                    {rows.map((item) => (
                        <ApplicantCard
                            item={item}
                            selected={selectedIds.has(item.id)}
                            atLimit={!available}
                            onSelect={value => toggle([item], value)}
                            match={matches.data?.find(match => match.applicationId === item.id)}
                            matchLoading={matches.isPending}
                            matchError={matches.isError}
                            showMatch={!allJobs && aiAccess.allowed}
                            jobTitle={
                                items.find((job) => job.id === jobId)?.title
                            }
                            onViewCv={setActiveCv}
                            key={item.id}
                        />
                    ))}
                </section>
            )}
            {allJobs && across.hasNextPage && <div className="flex flex-wrap items-center justify-center gap-3">
                {across.isFetchNextPageError && <p role="alert">Chưa tải được nhóm hồ sơ tiếp theo.</p>}
                <Button variant="outline" loading={across.isFetchingNextPage} onClick={() => void across.fetchNextPage()}>
                    {across.isFetchNextPageError ? "Thử lại" : "Tải thêm hồ sơ"}
                </Button>
            </div>}
            {activeCv && (
                <JobApplicantCvDialog
                    item={activeCv}
                    onClose={() => setActiveCv(null)}
                />
            )}
            {jobId && data && total > 0 && (
                <footer className="candidates-results-footer">
                    <span>
                        {total} hồ sơ · Trang {page}/{data.meta.totalPages}
                    </span>
                    <nav aria-label="Phân trang ứng viên">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={page <= 1 || applications.isFetching}
                            onClick={() => update({ page: String(page - 1) })}
                        >
                            <ChevronLeft size={14} />
                            Trang trước
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={
                                page >= data.meta.totalPages ||
                                applications.isFetching
                            }
                            onClick={() => update({ page: String(page + 1) })}
                        >
                            Trang sau
                            <ChevronRight size={14} />
                        </Button>
                    </nav>
                </footer>
            )}
            {accessError && aiAccess.isError && <Alert variant="error" title="Chưa kiểm tra được gói dịch vụ"><Button variant="outline" loading={aiAccess.isFetching} onClick={() => void aiAccess.refetch()}>Thử lại</Button></Alert>}
            <AiMatchingUpgradeDialog open={upgradeOpen && aiAccess.isSuccess && !aiAccess.allowed} onOpenChange={setUpgradeOpen} />
        </div>
    );
}
