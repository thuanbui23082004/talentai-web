"use client";

import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, LockKeyhole, MessageSquareText, Send, X } from "lucide-react";
import { Button, Modal, ModalContent, Select } from "@/components/ui";
import { listRecruiterJobs } from "@/features/jobs";
import { cn } from "@/lib/utils";
import { MAX_BULK_APPLICATIONS } from "@/lib/api/chat-schemas";
import { ApiError } from "@/lib/api/errors";
import { bulkError, deliveryReason, groupRecipients, templates, type SelectedApplication } from "../bulk-messaging";
import { chatKeys } from "../query-keys";
import { sendBulkMessages } from "../services/chat";
import type { BulkResult } from "../types";

function DeliverySummary({ result, applications }: { result: BulkResult; applications: SelectedApplication[] }) {
    const failures = result.results.filter(row => row.status === "FAILED");
    const unverified = failures.filter(row => !row.candidateId).length;
    return <div className="space-y-4 text-sm" role="status">
        <dl className="space-y-2">
            {[
                ["Hồ sơ đã chọn", result.totalApplications],
                ["Hồ sơ trùng người nhận", result.duplicatesRemoved],
                ["Ứng viên đã xác minh", result.totalCandidates],
                ["Gửi thành công", result.successCount],
                ["Ứng viên không thể gửi", result.failedCount - unverified],
                ...(unverified ? [["Hồ sơ chưa xác minh được", unverified]] : []),
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-3">
                <dt>{label}</dt><dd className="font-semibold">{value}</dd>
            </div>)}
        </dl>
        {!!failures.length && <ul className="max-h-60 divide-y divide-border overflow-y-auto border-t border-border">
            {failures.map(row => {
                const app = applications.find(item => item.id === row.applicationId);
                return <li key={row.applicationId} className="py-3">
                    <p className="font-medium">{app?.fullName || "Ứng viên"} · {app?.jobTitle} · #{row.applicationId.slice(-8)}</p>
                    <p className="mt-1 text-muted-foreground">{!row.candidateId && "Chưa xác minh hồ sơ. "}{deliveryReason(row.reason)}</p>
                </li>;
            })}
        </ul>}
    </div>;
}

function JobAttachment({ userId, value, onChange, disabled }: {
    userId: string; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
    const jobs = useQuery({
        queryKey: ["bulk-message-jobs", userId], retry: false,
        queryFn: async ({ signal }) => {
            const first = await listRecruiterJobs({ status: "ACTIVE", page: 1 }, signal);
            const items = [...first.items];
            for (let page = 2; page <= first.meta.totalPages; page++) {
                items.push(...(await listRecruiterJobs({ status: "ACTIVE", page }, signal)).items);
            }
            return items.filter(job => job.status === "open" && (!job.applicationDeadline || Date.parse(job.applicationDeadline) > Date.now())).map(job => ({ value: job.id, label: job.title }));
        },
    });
    const placeholder = jobs.isPending ? "Đang tải tin…" : jobs.isSuccess && !jobs.data.length ?
        "Chưa có tin đang tuyển" : "Không đính kèm";
    return <div className="space-y-2">
        <p className="font-medium" id="bulk-job">Đính kèm tin tuyển dụng (không bắt buộc)</p>
        <Select aria-labelledby="bulk-job" placeholder={placeholder} className="[&>span:first-child]:truncate" value={value} onValueChange={next => onChange(next ?? "")}
            disabled={disabled || (!value && !jobs.data?.length)}
            options={[{ value: "", label: placeholder }, ...jobs.data ?? []]} />
        {jobs.isError && <p role="alert">Chưa tải được tin đang tuyển. <button className="text-primary underline"
            type="button" onClick={() => void jobs.refetch()}>Thử lại</button></p>}
    </div>;
}

export function BulkMessageDialog({ userId, applications, children, onSelectionChange, onClose }: {
    userId: string; applications: SelectedApplication[]; children: ReactNode;
    onSelectionChange: (applications: SelectedApplication[]) => void; onClose: () => void;
}) {
    const [draft, setDraft] = useState<SelectedApplication[] | null>(null);
    const [removed, setRemoved] = useState<string[]>([]);
    const [content, setContent] = useState("");
    const [job, setJob] = useState("");
    const [template, setTemplate] = useState("");
    const client = useQueryClient();
    const send = useMutation({
        mutationFn: sendBulkMessages, retry: false, networkMode: "always",
        onSettled: () => { void client.invalidateQueries({ queryKey: chatKeys.all(userId) }); },
    });
    const selected = (draft ?? applications).filter(app => !removed.includes(app.applicantId) && app.status !== "withdrawn");
    const recipients = groupRecipients(selected);
    const retry = send.isError && (!(send.error instanceof ApiError) || send.error.status >= 500 ||
        send.error.code === "BULK_REQUEST_IN_PROGRESS");
    const locked = send.isPending || retry;
    function submit() {
        if (send.isPending || !content.trim() || !recipients.size) return;
        send.mutate(retry ? send.variables : {
            clientRequestId: crypto.randomUUID(), applicationIds: selected.map(app => app.id),
            content: content.trim(), ...(job && { attachedJobId: job }),
        });
    }
    function close() {
        if (!send.isPending) onClose();
    }

    function back() {
        onSelectionChange(selected);
        setRemoved([]);
        setDraft(null);
        send.reset();
    }
    const picking = !draft;
    return <Modal open onOpenChange={open => { if (!open) close(); }}>
        <ModalContent title={send.data ? "Kết quả gửi tin nhắn" : "Gửi tin nhắn hàng loạt"}
            className={cn("flex flex-col overflow-hidden p-0", picking ? "max-w-3xl" : "max-w-xl")}
            headerClassName="shrink-0 px-4 pt-5 pr-12 sm:px-6 sm:pt-6 sm:pr-14"
            headerActions={!send.data && <ol aria-label="Các bước gửi tin" className="mt-3 flex items-center gap-2 text-xs font-medium sm:text-sm">
                {["Chọn người nhận", "Soạn tin"].map((step, index) => {
                    const active = index === (picking ? 0 : 1);
                    return <li key={step} aria-current={active ? "step" : undefined}
                        className={cn("flex items-center gap-2", active ? "text-primary" : "text-muted-foreground")}>
                        {index === 1 && <span className="h-px w-5 bg-border sm:w-9" />}
                        <span className={cn("grid size-5 place-items-center rounded-full text-xs font-semibold",
                            active ? "bg-primary text-primary-foreground" : "bg-secondary text-primary")}>
                            {!picking && !index ? <Check size={13} /> : index + 1}
                        </span>{step}
                    </li>;
                })}
            </ol>}
            bodyClassName={cn("mt-5 min-h-0 overflow-y-auto overscroll-contain px-4 pb-5 text-sm sm:px-6 [scrollbar-width:thin]",
                picking ? "flex flex-col gap-4" : "space-y-4")}
            footerClassName="mt-0 shrink-0 items-center gap-2 px-4 py-4 sm:px-6"
            footer={send.data ? <Button onClick={close}>Đóng</Button> : picking ? <>
                <div className="mr-auto flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:w-auto">
                    <div aria-live="polite">
                        <p className="font-semibold text-primary">{recipients.size} người nhận</p>
                        <p className="text-xs text-muted-foreground">Đã chọn {selected.length}/{MAX_BULK_APPLICATIONS} hồ sơ</p>
                    </div>
                    {!!selected.length && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => onSelectionChange([])}>Bỏ chọn tất cả</Button>}
                </div>
                <Button variant="outline" onClick={close}>Hủy</Button>
                <Button className="max-sm:flex-1" disabled={!recipients.size} onClick={() => setDraft(selected)}>
                    <MessageSquareText />Soạn tin nhắn
                </Button>
            </> : <>
                <Button className="max-sm:px-3" variant="outline" disabled={send.isPending} onClick={retry ? close : back}>
                    {!retry && <ArrowLeft />}{retry ? "Đóng" : "Quay lại"}
                </Button>
                <Button className="max-sm:flex-1 max-sm:px-3" loading={send.isPending} disabled={!content.trim() || !recipients.size} onClick={submit}>
                    <Send size={16} />{retry ? "Kiểm tra lại kết quả" : `Gửi cho ${recipients.size} ứng viên`}
                </Button>
            </>}>
            {picking ? children : send.data ? <DeliverySummary applications={draft} result={send.data} /> : <>
                <div>
                    <p className="mb-2 font-medium" aria-live="polite">Người nhận ({recipients.size}) · {selected.length} hồ sơ ứng tuyển</p>
                    <div className="flex max-h-32 flex-wrap gap-2 overflow-y-auto">
                        {[...recipients].map(([id, group]) => {
                            const name = group[0].fullName || "Ứng viên #" + id.slice(-6);
                            return <button key={id} type="button" disabled={locked}
                                title={group.map(app => app.jobTitle).join(" · ")} aria-label={`Bỏ ${name} khỏi danh sách nhận`}
                                className="inline-flex max-w-full items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/15"
                                onClick={() => setRemoved([...removed, id])}>
                                <span className="truncate">{name}{group.length > 1 && ` · ${group.length} hồ sơ`}</span><X className="size-3.5 shrink-0" />
                            </button>;
                        })}
                    </div>
                    {!!removed.length && <button type="button" disabled={locked} className="mt-2 text-xs text-primary underline"
                        onClick={() => setRemoved([])}>Khôi phục người nhận đã bỏ</button>}
                </div>
                <div className="space-y-2">
                    <p className="font-medium" id="bulk-template">Mẫu tin nhắn</p>
                    <Select aria-labelledby="bulk-template" placeholder="Tự soạn" value={template} disabled={locked}
                        options={[{ value: "", label: "Tự soạn" }, ...templates.map(t => ({ value: t.label, label: t.label }))]}
                        onValueChange={value => {
                            setTemplate(value ?? "");
                            const chosen = templates.find(t => t.label === value);
                            if (chosen) setContent(chosen.content);
                        }} />
                </div>
                <div className="space-y-2">
                    <div className="flex justify-between gap-2">
                        <label className="font-medium" htmlFor="bulk-content">Nội dung tin nhắn <span className="text-destructive">*</span></label>
                        <span className="text-xs text-muted-foreground">{content.length}/2000</span>
                    </div>
                    <textarea id="bulk-content" disabled={locked} value={content} rows={4} required maxLength={2000}
                        placeholder="Nhập nội dung gửi riêng cho từng ứng viên…"
                        className="w-full resize-y rounded-xl border border-border bg-card p-3 leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        onChange={event => { setContent(event.target.value); setTemplate(""); }} />
                    <p className="text-xs text-muted-foreground">Dùng <code>{"{{candidateName}}"}</code> để tự động điền tên từng ứng viên.</p>
                </div>
                <JobAttachment userId={userId} value={job} onChange={setJob} disabled={locked} />
                <p className="flex items-start gap-2 rounded-xl bg-secondary p-3 text-xs leading-relaxed text-primary">
                    <LockKeyhole className="mt-0.5 size-4 shrink-0" />Mỗi ứng viên chỉ nhận một tin nhắn riêng, kể cả khi ứng tuyển nhiều vị trí. Trạng thái hồ sơ không thay đổi.
                </p>
                {send.isError && <p role="alert" className="text-destructive">{bulkError(send.error)}</p>}
            </>}
        </ModalContent>
    </Modal>;
}
