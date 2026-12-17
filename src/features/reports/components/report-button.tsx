"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Flag, Plus } from "lucide-react";
import { useSession } from "@/features/auth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { Modal, ModalContent } from "@/components/ui/modal";
import { useCreateReport } from "../hooks/use-reports";
import { ApiError } from "@/lib/api/errors";
import { REASON_LABELS } from "../labels";
import type { ReportSubject, ViolationReportInput } from "../types";
import { ReportSubjectPicker } from "./report-subject-picker";

export function ReportButton(subject: ReportSubject) {
    const { user, isPending } = useSession();
    const [open, setOpen] = useState(false);
    if (isPending) return <Button variant="outline" disabled><Flag size={16} /> Báo cáo vi phạm</Button>;
    if (!user) return <Link href="/login" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm"><Flag size={16} />Báo cáo vi phạm</Link>;
    return <>
        <Button variant="outline" onClick={() => setOpen(true)}><Flag size={16} /> Báo cáo vi phạm</Button>
        {open && <ReportDialog fixed={subject} onClose={() => setOpen(false)} />}
    </>;
}

type CreateProps = { page: number; onCreated: () => void };

export function CreateReportButton(props: CreateProps) {
    const [open, setOpen] = useState(false);
    return <>
        <Button onClick={() => setOpen(true)}><Plus size={16} aria-hidden="true" />Tạo báo cáo</Button>
        {open && <ReportDialog {...props} onClose={() => setOpen(false)} />}
    </>;
}

function ReportDialog({ fixed, page = 1, onCreated, onClose }: Partial<CreateProps> & { fixed?: ReportSubject; onClose: () => void }) {
    const [initialTarget, setInitialTarget] = useState<ReportSubject["target"]>("jobs");
    const [selected, setSelected] = useState(fixed);
    const [reason, setReason] = useState<ViolationReportInput["reason"] | "">("");
    const [description, setDescription] = useState("");
    const [evidenceUrl, setEvidenceUrl] = useState("");
    const sending = useRef(false);
    const mutation = useCreateReport(page > 1);
    const { toast } = useToast();
    const title = fixed ? (fixed.target === "jobs" ? "Báo cáo việc làm" : "Báo cáo công ty") : "Tạo báo cáo vi phạm";
    const canSubmit = selected && reason && description.trim() && !mutation.isPending;
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!canSubmit || !selected || !reason || sending.current) return;
        sending.current = true;
        try {
            const { target, targetId, targetTitle } = selected;
            await mutation.mutateAsync({ target, input: {
                targetId, targetTitle: targetTitle.slice(0, 255), reason, description: description.trim(),
                ...(evidenceUrl.trim() ? { evidenceUrl: evidenceUrl.trim() } : {}),
            } });
            onCreated?.();
            onClose();
            toast({ title: "Đã gửi báo cáo vi phạm." });
        } catch {
            sending.current = false;
        }
    }
    return <Modal open onOpenChange={open => { if (!open && !sending.current) onClose(); }}>
        <ModalContent title={title} className="ui-scrollbar-subtle max-w-xl p-4 sm:p-6" bodyClassName="mt-4 space-y-4">
            {fixed ? <p className="break-words text-sm">{fixed.targetTitle}</p> : selected ? (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/50 p-3 text-sm">
                    <div className="min-w-0 break-words">
                        <p className="mb-1 text-xs text-primary">{selected.target === "jobs" ? "Tin tuyển dụng" : "Công ty"}</p>
                        <strong>{selected.targetTitle}</strong>
                        {selected.detail && <p className="text-xs text-muted-foreground">{selected.detail}</p>}
                    </div>
                    <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => { mutation.reset(); setInitialTarget(selected.target); setSelected(undefined); }}>Chọn lại</Button>
                </div>
            ) : <ReportSubjectPicker initialTarget={initialTarget} onSelect={setSelected} />}
            <form onSubmit={submit}>
                <fieldset className="space-y-4" disabled={mutation.isPending}>
                    <label className="block text-sm font-medium">Lý do
                        <select required value={reason} onChange={event => setReason(event.target.value as typeof reason)} className="mt-1.5 w-full rounded-lg border border-border bg-card p-3">
                            <option value="" disabled>Chọn lý do báo cáo</option>
                            {Object.entries(REASON_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                    <label className="block text-sm font-medium">Mô tả vi phạm
                        <textarea required maxLength={3000} rows={4} value={description} onChange={event => setDescription(event.target.value)} className="mt-1.5 w-full rounded-lg border border-border bg-card p-3" placeholder="Mô tả cụ thể dấu hiệu vi phạm" />
                    </label>
                    <label className="block text-sm font-medium">Liên kết bằng chứng (không bắt buộc)
                        <input type="url" pattern="https?://.+" title="Nhập liên kết bắt đầu bằng http:// hoặc https://" maxLength={2048} value={evidenceUrl} onChange={event => setEvidenceUrl(event.target.value)} className="mt-1.5 w-full rounded-lg border border-border bg-card p-3" placeholder="https://..." />
                    </label>
                    {mutation.isError && <ActionFeedback variant="error" title={mutation.error instanceof ApiError && mutation.error.status === 409 ? "Báo cáo này đã được gửi và đang được xử lý." : "Không thể gửi báo cáo. Vui lòng thử lại."} />}
                    <div className="flex justify-end gap-2 border-t border-border pt-4">
                        <Button type="button" variant="outline" onClick={onClose}>Hủy</Button>
                        <Button type="submit" disabled={!canSubmit}>{mutation.isPending ? "Đang gửi…" : "Gửi báo cáo"}</Button>
                    </div>
                </fieldset>
            </form>
        </ModalContent>
    </Modal>;
}
