"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, Eye, LoaderCircle, RefreshCw, Send, XCircle } from "lucide-react";
import { Button, Modal, ModalContent } from "@/components/ui";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { BULK_TARGETS, canMoveInBulk, POSITION, statusPlan, type Status, type StatusPlan } from "../../bulk-status";
import { useBulkStatus } from "../../hooks/use-bulk-status";
import { statusMessages, getRejectionTemplates, JOB_APPLICANT_STATUS_LABELS as labels } from "../../job-applicant-messages";
import type { JobApplicant } from "../../types";

const templates = getRejectionTemplates(POSITION);
const selectStyle = "mt-1.5 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm";

function identity(row: JobApplicant) {
    return <span className="block min-w-0 [overflow-wrap:anywhere]">
        <strong className="block font-semibold">{row.fullName || row.email || "Ứng viên #" + row.applicantId.slice(-6)}</strong>
        <span className="text-xs text-muted-foreground">{row.jobTitle || "Chưa cập nhật vị trí"}</span>
    </span>;
}

export function BulkStatusDialog({ userId, rows, setRows, picking, setPicking, onClose, children }: {
    userId: string; rows: JobApplicant[]; setRows: (rows: JobApplicant[]) => void;
    picking: boolean; setPicking: (value: boolean) => void; onClose: () => void; children: ReactNode;
}) {
    const [target, setTarget] = useState<Status>();
    const [text, setText] = useState("");
    const [preview, setPreview] = useState<StatusPlan>();
    const [notice, setNotice] = useState("");
    const { run, recheck, results, busy, error, reset } = useBulkStatus(userId);
    const plan = target ? statusPlan(rows, target, text) : [];
    const excluded = target ? rows.filter(row => !canMoveInBulk(row.status, target)) : [];
    const longest = Math.max(text.length, ...plan.map(item => item.values.note.length));
    const saving = busy === "saving";
    const showingResults = saving || results.length > 0;
    const failed = results.filter(result => result.error);
    const skipped = failed.filter(result => result.skipped).length;
    const total = preview?.length ?? 0;
    const percent = total ? Math.round(results.length * 100 / total) : 0;
    const title = saving ? "Đang cập nhật trạng thái hồ sơ…" : showingResults ? "Kết quả cập nhật" :
        preview ? "Xem trước và xác nhận" : "Chuyển trạng thái hàng loạt";

    async function retry() {
        if (!target) return;
        const review = await recheck(target);
        if (!review) return;
        setRows(review.eligible);
        setNotice(`Đã tải lại ${review.eligible.length} hồ sơ có thể thử lại. ${review.excluded.length} hồ sơ được bỏ qua. Hãy kiểm tra trạng thái mới trước khi xác nhận.`);
        setPreview(undefined);
        reset();
    }

    return <Modal open onOpenChange={open => { if (!open && !busy) onClose(); }}>
        <ModalContent title={title}
            className={cn("flex max-w-3xl flex-col overflow-hidden p-0", busy && "[&>button]:hidden")}
            headerClassName="shrink-0 px-4 pt-5 pr-12 sm:px-6 sm:pt-6 sm:pr-14"
            bodyClassName={cn("mt-4 min-h-0 overflow-y-auto overscroll-contain px-4 pb-5 text-sm sm:px-6 [scrollbar-width:thin]",
                picking ? "flex flex-col gap-4" : "space-y-4")}
            footerClassName="mt-0 shrink-0 items-center gap-2 px-4 py-4 sm:px-6"
            footer={saving ? null : showingResults ? <>
                <Button variant="outline" disabled={!!busy} onClick={onClose}>Đóng</Button>
                {!!failed.length && <Button loading={!!busy} onClick={retry}><RefreshCw />Kiểm tra lại {failed.length} hồ sơ</Button>}
            </> : picking ? <>
                <span className="mr-auto text-sm font-medium">Đã chọn {rows.length}/50 hồ sơ</span>
                {!!rows.length && <Button variant="ghost" size="sm" onClick={() => setRows([])}>Bỏ chọn tất cả</Button>}
                <Button disabled={!rows.length} onClick={() => setPicking(false)}>Tiếp tục <ArrowRight /></Button>
            </> : preview ? <>
                <Button variant="outline" onClick={() => { reset(); setPreview(undefined); }}>Chỉnh sửa</Button>
                <Button onClick={() => void run(preview)}><Send />Xác nhận chuyển {total} hồ sơ</Button>
            </> : <>
                <Button variant="outline" onClick={() => { setPicking(true); setNotice(""); }}>Chọn lại hồ sơ</Button>
                <Button disabled={!plan.length || !text.trim() || longest > 2000} onClick={() => setPreview(plan)}>
                    <Eye />Xem trước ({plan.length})
                </Button>
            </>}>
            {!showingResults && <ol className="flex flex-wrap gap-2 text-xs font-medium" aria-label="Các bước chuyển trạng thái">
                {["Chọn hồ sơ", "Soạn phản hồi", "Xác nhận"].map((label, i) => {
                    const active = i === (picking ? 0 : preview ? 2 : 1);
                    return <li key={label} aria-current={active ? "step" : undefined}
                        className={cn("rounded-full px-3 py-1.5", active ? "bg-secondary text-primary" : "text-muted-foreground")}>{i + 1}. {label}</li>;
                })}
            </ol>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {showingResults ? <>
                <div className="space-y-3 rounded-xl bg-secondary/40 p-4" role="status">
                    <div className="flex justify-between font-semibold"><span>Đã xử lý {results.length}/{total} hồ sơ</span><span className="text-primary">{percent}%</span></div>
                    <progress className="block h-2 w-full accent-primary" value={results.length} max={total} aria-label="Tiến trình cập nhật" />
                    <div className="flex flex-wrap gap-4 text-xs font-medium">
                        <span className="text-success">Thành công {results.length - failed.length}</span>
                        <span className="text-destructive">Thất bại {failed.length - skipped}</span>
                        {!!skipped && <span>Chưa gửi {skipped}</span>}
                    </div>
                </div>
                {saving && <p className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Vui lòng giữ trang này mở cho đến khi hoàn tất.</p>}
                <ul className="divide-y divide-border">
                    {results.map(({ row, error, skipped }) => <li key={row.id} className="grid gap-1 py-3 sm:grid-cols-2 sm:gap-4">
                        {identity(row)}
                        {error ? <span className="flex gap-2 text-xs leading-5 text-destructive"><XCircle className="size-4 shrink-0" />{skipped && "Chưa gửi. "}{error}</span>
                            : <span className="flex items-center gap-2 text-success"><CheckCircle2 className="size-4" />{labels[row.status]}</span>}
                    </li>)}
                </ul>
            </> : picking ? <>
                {!!rows.length && <details className="shrink-0 rounded-xl bg-secondary/40 px-3 py-2 text-xs">
                    <summary className="cursor-pointer font-medium text-primary">Hồ sơ đã chọn ({rows.length})</summary>
                    <div className="mt-2 flex max-h-24 flex-wrap gap-2 overflow-auto [scrollbar-width:thin]">
                        {rows.map(row => <button key={row.id} type="button"
                            className="rounded-lg border border-border bg-card px-2 py-1 text-left [overflow-wrap:anywhere] hover:text-destructive"
                            aria-label={`Bỏ chọn ${row.fullName || row.email} · ${row.jobTitle}`}
                            onClick={() => setRows(rows.filter(other => other.id !== row.id))}>
                            {row.fullName || row.email || "Ứng viên"} · {row.jobTitle || "Chưa cập nhật vị trí"} ×
                        </button>)}
                    </div>
                </details>}
                {children}
            </> : <>
                {notice && <p role="status" className="text-sm text-primary">{notice}</p>}
                {!preview && <>
                    <label className="block font-medium">Trạng thái mới
                        <select className={selectStyle} value={target ?? ""} onChange={event => {
                            const next = BULK_TARGETS.find(status => status === event.target.value);
                            setTarget(next);
                            setText(next ? statusMessages[next] ?? "" : "");
                        }}>
                            <option value="" disabled>Chọn trạng thái</option>
                            {BULK_TARGETS.map(status => {
                                const count = rows.filter(row => canMoveInBulk(row.status, status)).length;
                                return <option key={status} value={status} disabled={!count}>{labels[status]} ({count})</option>;
                            })}
                        </select>
                    </label>
                    <p className="text-xs text-muted-foreground">Để chuyển sang phỏng vấn, hãy đặt lịch riêng trong từng hồ sơ.</p>
                </>}
                {target && <>
                    <div className="rounded-xl bg-secondary/40 p-4">
                        <p className="font-semibold">{plan.length}/{rows.length} hồ sơ {target === "offered" ? "đúng giai đoạn" : "đủ điều kiện"} → {labels[target]}</p>
                        {target === "offered" && <p className="mt-1 text-xs leading-5">Chỉ gửi đề nghị khi ứng viên đã hoàn tất phỏng vấn với kết quả đạt. Hệ thống sẽ kiểm tra từng hồ sơ khi xác nhận.</p>}
                        {!!excluded.length && <details className="mt-2 text-xs leading-6">
                            <summary className="cursor-pointer text-primary">Bỏ qua {excluded.length} hồ sơ do trạng thái hiện tại</summary>
                            {excluded.map(row => <p key={row.id}>{row.fullName || row.email} · {row.jobTitle} · {labels[row.status]}</p>)}
                        </details>}
                    </div>
                    {!preview && <>
                        {target === "rejected" && <label className="block font-medium">Mẫu lý do từ chối
                            <select className={selectStyle} value={templates.find(t => t.message === text)?.message ?? ""} onChange={event => setText(event.target.value)}>
                                <option value="" disabled>Chọn mẫu hoặc tự viết phản hồi</option>
                                {templates.map(t => <option key={t.label} value={t.message}>{t.label}</option>)}
                            </select>
                        </label>}
                        <label className="block font-medium">Phản hồi cho ứng viên
                            <Textarea className="mt-1.5 min-h-32 font-normal" required maxLength={2000} rows={6}
                                value={text} onChange={event => setText(event.target.value)} placeholder="Nhập nội dung phản hồi…" />
                        </label>
                        <div className="flex justify-between gap-3 text-xs text-muted-foreground">
                            <span>Dùng <strong>{POSITION}</strong> để chèn tên vị trí của từng đơn. Mỗi đơn nhận một phản hồi riêng.</span>
                            <span className={longest > 2000 ? "text-destructive" : ""}>{longest}/2000</span>
                        </div>
                    </>}
                </>}
                {preview && <>
                    <p className="text-xs text-muted-foreground">Kiểm tra nội dung ứng viên sẽ nhận. Mở từng hồ sơ để xem phản hồi tương ứng.</p>
                    {preview.map(({ row, values }, index) => <details key={row.id} open={index === 0}
                        className="rounded-xl border border-border p-3">
                        <summary className="cursor-pointer">
                            <span className="inline-flex max-w-[92%] flex-wrap items-center gap-2 align-middle">
                                {identity(row)}
                                <span className="text-xs text-muted-foreground">{labels[row.status]} → {labels[values.status]}</span>
                            </span>
                        </summary>
                        <p className="mt-3 border-t border-border pt-3 leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">{values.note}</p>
                    </details>)}
                </>}
            </>}
        </ModalContent>
    </Modal>;
}
