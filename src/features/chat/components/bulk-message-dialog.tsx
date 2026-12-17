"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, Send, X } from "lucide-react";
import { Button, Modal, ModalContent, Select } from "@/components/ui";
import { listRecruiterJobs } from "@/features/jobs";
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
    return <div className="space-y-2">
        <p className="font-medium" id="bulk-job">Đính kèm tin tuyển dụng (không bắt buộc)</p>
        <Select aria-labelledby="bulk-job" value={value} onValueChange={next => onChange(next ?? "")}
            disabled={disabled || (!value && !jobs.data?.length)}
            options={[{ value: "", label: jobs.isPending ? "Đang tải tin…" : jobs.isSuccess && !jobs.data.length ?
                "Chưa có tin đang tuyển" : "Không đính kèm" }, ...jobs.data ?? []]} />
        {jobs.isError && <p role="alert">Chưa tải được tin đang tuyển. <button className="text-primary underline"
            type="button" onClick={() => void jobs.refetch()}>Thử lại</button></p>}
    </div>;
}

export function BulkMessageDialog({ userId, applications, onClose }: {
    userId: string; applications: SelectedApplication[]; onClose: (completed: boolean) => void;
}) {
    const [removed, setRemoved] = useState<string[]>([]);
    const [content, setContent] = useState("");
    const [job, setJob] = useState("");
    const [template, setTemplate] = useState("");
    const client = useQueryClient();
    const send = useMutation({
        mutationFn: sendBulkMessages, retry: false, networkMode: "always",
        onSettled: () => { void client.invalidateQueries({ queryKey: chatKeys.all(userId) }); },
    });
    const selected = applications.filter(app => !removed.includes(app.applicantId) && app.status !== "withdrawn");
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
        if (!send.isPending) onClose(send.isSuccess);
    }

    return <Modal open onOpenChange={open => { if (!open) close(); }}>
        <ModalContent title={send.data ? "Kết quả gửi tin nhắn" : "Gửi tin nhắn hàng loạt"}
            className="max-w-xl p-5 sm:p-6" bodyClassName="space-y-4 text-sm"
            footer={send.data ? <Button onClick={close}>Đóng</Button> : <>
                <Button variant="outline" disabled={send.isPending} onClick={close}>{retry ? "Đóng" : "Hủy"}</Button>
                <Button loading={send.isPending} disabled={!content.trim() || !recipients.size} onClick={submit}>
                    <Send size={16} />{retry ? "Kiểm tra lại kết quả" : `Gửi cho ${recipients.size} ứng viên`}
                </Button>
            </>}>
            {send.data ? <DeliverySummary applications={applications} result={send.data} /> : <>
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
                    <Select aria-labelledby="bulk-template" value={template} disabled={locked}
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
