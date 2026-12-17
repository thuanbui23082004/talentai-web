"use client";

import { useState } from "react";
import { ArrowRightLeft, ChevronLeft, ChevronRight, MessagesSquare, UsersRound } from "lucide-react";
import { CandidateAvatar } from "@/components/shared/candidate-avatar";
import { Button, Checkbox, Select } from "@/components/ui";
import { useSession } from "@/features/auth";
import { BulkMessageDialog } from "@/features/chat";
import { BulkStatusDialog } from "./bulk-status-dialog";
import { canMoveInBulk } from "../../bulk-status";
import { useRecruiterJobs } from "@/features/jobs";
import { MAX_BULK_APPLICATIONS } from "@/lib/api/chat-schemas";
import { cn } from "@/lib/utils";
import { useAllJobApplicants } from "../../hooks/use-all-job-applicants";
import { useJobApplicants } from "../../hooks/use-recruiter-applications";
import { JOB_APPLICANT_STATUS_LABELS } from "../../job-applicant-messages";
import type { JobApplicant } from "../../types";

const statusColors: Record<JobApplicant["status"], string> = {
    submitted: "bg-info-soft text-info-foreground",
    reviewing: "bg-warning-soft text-warning-foreground",
    shortlisted: "bg-success-soft text-success-foreground",
    interview_scheduled: "bg-secondary text-primary",
    offered: "bg-info-soft text-info-foreground",
    hired: "bg-success-soft text-success-foreground",
    rejected: "bg-destructive/10 text-destructive",
    withdrawn: "bg-muted text-muted-foreground",
};

const statusOptions = [
    { value: "", label: "Tất cả trạng thái" },
    ...Object.entries(JOB_APPLICANT_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

export function ApplicantMessaging() {
    const { user } = useSession();
    const [open, setOpen] = useState<"message" | "status" | null>(null);
    if (user?.role !== "recruiter") return null;
    return <>
        <div className="flex flex-wrap gap-2 max-sm:w-full">
            <Button variant="outline" className="max-sm:w-full" onClick={() => setOpen("status")}>
                <ArrowRightLeft />Chuyển trạng thái hàng loạt
            </Button>
            <Button className="max-sm:w-full" onClick={() => setOpen("message")}>
                <MessagesSquare />Gửi tin nhắn hàng loạt
            </Button>
        </div>
        {open && <RecipientPicker key={user.id} userId={user.id} moving={open === "status"} onClose={() => setOpen(null)} />}
    </>;
}

function RecipientPicker({ userId, moving, onClose }: { userId: string; moving: boolean; onClose: () => void }) {
    const [job, setJob] = useState({ id: "", title: "" });
    const [jobPage, setJobPage] = useState(1);
    const [status, setStatus] = useState<JobApplicant["status"]>();
    const [page, setPage] = useState(1);
    const [selection, setSelection] = useState<JobApplicant[]>([]);
    const [picking, setPicking] = useState(true);
    const jobs = useRecruiterJobs({ page: jobPage, pageSize: 100 });
    const options = [
        { value: "", label: "Tất cả tin tuyển dụng" },
        ...(jobs.data?.items ?? []).map(item => ({ value: item.id, label: item.title })),
    ];
    if (job.id && !options.some(option => option.value === job.id)) options.push({ value: job.id, label: job.title });

    const across = useAllJobApplicants(picking && !job.id, status);
    const single = useJobApplicants(job.id, { status, page, pageSize: 9 }, picking && !!job.id);
    const listing = job.id ? single : across;
    const items = job.id ? single.data?.items ?? [] : [...new Map(across.data?.pages.flatMap(batch =>
        batch.items.map(item => [item.id, item] as const))).values()];
    const selectable = (item: JobApplicant) => moving ? canMoveInBulk(item.status) : item.status !== "withdrawn";
    const eligible = items.filter(selectable);
    const excluded = new Set(items.filter(item => !selectable(item)).map(item => item.id));
    const selected = moving ? selection : selection.filter(item => !excluded.has(item.id));
    const ids = new Set(selected.map(item => item.id));
    const remaining = MAX_BULK_APPLICATIONS - ids.size;
    const allChecked = eligible.length > 0 && eligible.every(item => ids.has(item.id));
    const partial = !allChecked && eligible.some(item => ids.has(item.id));
    const hasMore = !job.id && across.hasNextPage;
    const pageCount = single.data?.meta.totalPages ?? 0;

    function toggle(rows: JobApplicant[], checked: boolean) {
        if (!checked) {
            const remove = new Set(rows.map(item => item.id));
            setSelection(selected.filter(item => !remove.has(item.id)));
            return;
        }
        const additions = rows.filter(item => selectable(item) && !ids.has(item.id)).slice(0, remaining);
        setSelection([...selected, ...additions]);
    }

    const picker = <>
        <div className="grid shrink-0 gap-3 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] sm:gap-4">
            <div className="grid min-w-0 gap-1.5">
                <span id="recipient-job" className="text-xs font-medium text-muted-foreground">Tin tuyển dụng</span>
                <Select aria-labelledby="recipient-job" placeholder="Tất cả tin tuyển dụng" className="min-w-0 [&>span:first-child]:truncate"
                    value={job.id} options={options} disabled={jobs.isPending} onValueChange={value => {
                        setJob({ id: value ?? "", title: options.find(o => o.value === value)?.label ?? "" });
                        setPage(1);
                    }} />
            </div>
            <div className="grid min-w-0 gap-1.5">
                <span id="recipient-status" className="text-xs font-medium text-muted-foreground">Trạng thái hồ sơ</span>
                <Select aria-labelledby="recipient-status" placeholder="Tất cả trạng thái" value={status ?? ""} options={statusOptions}
                    onValueChange={value => {
                        setStatus(value && Object.hasOwn(JOB_APPLICANT_STATUS_LABELS, value) ? value as JobApplicant["status"] : undefined);
                        setPage(1);
                    }} />
            </div>
        </div>
        {jobs.isError && <p role="alert">Không tải được bộ lọc tin. <button className="text-primary underline" onClick={() => void jobs.refetch()}>Thử lại</button></p>}
        {((jobs.data?.meta.totalPages ?? 0) > 1 || jobPage > 1) &&
            <PageControls label="Danh mục tin" page={jobPage} total={jobs.data?.meta.totalPages ?? jobPage}
                busy={jobs.isFetching} onChange={setJobPage} />}
        <div className="min-h-36 max-h-[29rem] overflow-y-auto overscroll-contain rounded-xl border border-border [scrollbar-width:thin]">
            <div className="sticky top-0 z-10 grid grid-cols-[1fr_auto] items-center gap-3 border-b border-border bg-background px-3 py-3 text-xs font-semibold text-muted-foreground sm:grid-cols-[1.2fr_1fr_10rem] sm:px-4">
                <Checkbox label="Ứng viên" aria-label="Chọn tất cả đang hiển thị" checked={allChecked}
                    className="items-center gap-3 text-xs [&_input]:mt-0"
                    ref={node => { if (node) node.indeterminate = partial; }}
                    disabled={!eligible.length || (!allChecked && !remaining)} onCheckedChange={checked => toggle(eligible, checked)} />
                <span className="hidden sm:block">Vị trí ứng tuyển</span>
                <span className="text-right">Trạng thái</span>
            </div>
            {listing.isPending ? <div role="status" className="p-10 text-center text-muted-foreground">Đang tải hồ sơ…</div> :
                listing.isError && !items.length ? <div role="alert" className="grid justify-items-center gap-3 p-8">
                    Không tải được danh sách hồ sơ.
                    <Button variant="outline" size="sm" onClick={() => void listing.refetch()}>Thử lại</Button>
                </div> : !items.length ? <div className="grid justify-items-center gap-2 px-4 py-9 text-center text-muted-foreground">
                    <UsersRound size={26} />
                    {hasMore ? "Chưa có hồ sơ phù hợp trong các tin đã tải." : "Không có hồ sơ phù hợp với bộ lọc."}
                </div> : <ul className="divide-y divide-border">
                    {items.map(item => {
                        const checked = ids.has(item.id);
                        const disabled = !checked && (!selectable(item) || !remaining);
                        const name = item.fullName || "Ứng viên #" + item.applicantId.slice(-6);
                        const position = item.jobTitle || job.title || "Chưa cập nhật vị trí";
                        return <li key={item.id}>
                            <label className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3.5 sm:grid-cols-[1.2fr_1fr_10rem] sm:gap-3 sm:px-4",
                                checked && "bg-secondary/50", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-secondary/35")}>
                                <span className="flex min-w-0 items-center gap-3">
                                    <input type="checkbox" className="ui-choice shrink-0 rounded" checked={checked} disabled={disabled}
                                        aria-label={`Chọn hồ sơ ${name} · ${position}`} onChange={e => toggle([item], e.target.checked)} />
                                    <CandidateAvatar className="hidden size-9 bg-secondary text-xs font-semibold text-primary sm:inline-flex" name={name} src={item.avatarUrl} />
                                    <span className="min-w-0 [overflow-wrap:anywhere]">
                                        <span className="block font-semibold">{name}</span>
                                        <span className="mt-0.5 block text-xs text-muted-foreground sm:hidden">{position}</span>
                                    </span>
                                </span>
                                <span className="hidden text-[13px] text-muted-foreground [overflow-wrap:anywhere] sm:block">{position}</span>
                                <span className={cn("max-w-28 justify-self-end rounded-full px-2.5 py-1 text-center text-xs font-medium sm:max-w-full", statusColors[item.status])}>
                                    {JOB_APPLICANT_STATUS_LABELS[item.status]}
                                </span>
                            </label>
                        </li>;
                    })}
                </ul>}
            {hasMore && <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border py-2">
                {across.isFetchNextPageError && <span role="alert">Chưa tải được nhóm tiếp theo.</span>}
                <Button variant="ghost" size="sm" className="text-primary" loading={across.isFetchingNextPage}
                    onClick={() => void across.fetchNextPage()}>{across.isFetchNextPageError ? "Thử lại" : "Tải thêm hồ sơ"}</Button>
            </div>}
        </div>
        {job.id && pageCount > 1 && <PageControls label="Hồ sơ" page={page} total={pageCount} busy={single.isFetching} onChange={setPage} />}
        {(excluded.size > 0 || !remaining) && <p className="text-xs text-muted-foreground" role="status">
            {!remaining ? "Đã chọn tối đa 50 hồ sơ. Bỏ chọn một hồ sơ để thêm người khác." : moving ? "Không thể chuyển hồ sơ đã rút, đã tuyển hoặc đã từ chối." : "Không thể chọn hồ sơ đã rút."}
        </p>}
    </>;
    if (moving) return <BulkStatusDialog userId={userId} rows={selected} setRows={setSelection}
        picking={picking} setPicking={setPicking} onClose={onClose}>{picker}</BulkStatusDialog>;
    return <BulkMessageDialog userId={userId} applications={selected} onSelectionChange={next => {
        const keep = new Set(next.map(item => item.id));
        setSelection(selected.filter(item => keep.has(item.id)));
    }} onClose={onClose}>{picker}</BulkMessageDialog>;
}

function PageControls({ label, page, total, busy, onChange }: {
    label: string; page: number; total: number; busy: boolean; onChange: (page: number) => void;
}) {
    return <nav aria-label={label} className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
        <span>{label} · Trang {page}/{total}</span>
        <Button variant="outline" size="icon-sm" disabled={busy || page <= 1} aria-label="Trang trước" onClick={() => onChange(page - 1)}><ChevronLeft /></Button>
        <Button variant="outline" size="icon-sm" disabled={busy || page >= total} aria-label="Trang sau" onClick={() => onChange(page + 1)}><ChevronRight /></Button>
    </nav>;
}
