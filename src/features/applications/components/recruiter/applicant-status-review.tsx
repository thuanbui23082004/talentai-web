"use client";

import { useRef, useState } from "react";
import { ArrowRight, Eye, FileText, Send } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button, Modal, ModalContent } from "@/components/ui";
import { JOB_APPLICANT_STATUS_LABELS as labels } from "../../job-applicant-messages";
import type { JobApplicant } from "../../types";

type Status = JobApplicant["status"];
export type StatusChange = { applicant: JobApplicant; status: Status };

const messages: Partial<Record<Status, string>> = {
    reviewing: "Cảm ơn bạn đã ứng tuyển. Chúng tôi đang xem xét hồ sơ của bạn và sẽ liên hệ khi có kết quả.",
    shortlisted: "Hồ sơ của bạn đã vượt qua vòng sơ tuyển. Chúng tôi sẽ liên hệ để trao đổi về bước tiếp theo.",
    offered: "Chúng tôi rất vui được gửi đến bạn đề nghị làm việc. Vui lòng liên hệ với chúng tôi nếu bạn cần trao đổi thêm.",
    hired: "Chúc mừng bạn đã trúng tuyển! Chúng tôi sẽ liên hệ với bạn để hướng dẫn các bước nhận việc.",
};

const rejectionReasons = [
    ["Kinh nghiệm", "Kinh nghiệm hiện tại của bạn chưa phù hợp với yêu cầu của vị trí này."],
    ["Kỹ năng chuyên môn", "Chúng tôi ưu tiên hồ sơ có kỹ năng chuyên môn sát hơn với yêu cầu của vị trí này."],
    ["Mức lương", "Mức lương kỳ vọng của bạn hiện nằm ngoài ngân sách của vị trí này."],
    ["Đã tuyển đủ", "Chúng tôi đã tuyển đủ số lượng cho vị trí này."],
    ["Đã chọn ứng viên khác", "Chúng tôi đã quyết định tiếp tục với một ứng viên khác cho vị trí này."],
] as const;

export function ApplicantStatusReview({ change, current, disabled, onClose, onConfirm }: {
    change: StatusChange;
    current?: JobApplicant;
    disabled: boolean;
    onClose: () => void;
    onConfirm: (note: string) => void;
}) {
    const { applicant, status } = change;
    const [text, setText] = useState(messages[status] ?? "");
    const [preview, setPreview] = useState(false);
    const confirmed = useRef(false);
    const note = text.trim();
    const changed = !current || current.id !== applicant.id || current.version !== applicant.version || current.status !== applicant.status;
    const blocked = disabled || changed || !note || text.length > 2000;
    const rejecting = status === "rejected";

    function confirm() {
        if (!preview || blocked || confirmed.current) return;
        confirmed.current = true;
        onConfirm(note);
    }

    return <Modal open onOpenChange={open => { if (!open) onClose(); }}>
        <ModalContent title={preview ? "Xem trước phản hồi" : "Chuyển trạng thái hồ sơ"}
            className="ui-scrollbar-subtle max-w-xl p-4 sm:p-6" bodyClassName="mt-4 space-y-4"
            footerClassName="mt-4 gap-2 pt-4"
            footer={<>
                <Button variant="outline" onClick={onClose}>Hủy</Button>
                {preview ? <>
                    <Button variant="ghost" onClick={() => setPreview(false)}>Chỉnh sửa</Button>
                    <Button disabled={blocked} onClick={confirm}><Send size={16} aria-hidden="true" />Xác nhận chuyển</Button>
                </> : <Button disabled={blocked} onClick={() => setPreview(true)}><Eye size={16} aria-hidden="true" />Xem trước</Button>}
            </>}>
            <section className="rounded-xl bg-secondary/40 p-4 text-sm">
                <div className="flex items-center gap-3">
                    <FileText aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    <div className="min-w-0 break-words">
                        <p className="font-semibold">{applicant.fullName || applicant.email || "Ứng viên"}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{applicant.jobTitle}</p>
                    </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
                    <span>{labels[applicant.status]}</span>
                    <ArrowRight size={15} aria-label="Chuyển sang" />
                    <strong className={rejecting ? "text-destructive" : "text-primary"}>{labels[status]}</strong>
                </div>
            </section>
            {preview ? <div role="region" aria-label="Nội dung phản hồi" className="rounded-xl border border-border p-4">
                <p className="text-xs font-medium text-muted-foreground">Phản hồi cho ứng viên</p>
                <p className="mt-2 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">{note}</p>
            </div> : <>
                {rejecting && <label className="block text-sm font-medium">Mẫu lý do từ chối
                    <select className="mt-2 w-full rounded-lg border border-border bg-card p-3" value="" onChange={event => {
                        const reason = event.target.value;
                        if (reason) setText(`Cảm ơn bạn đã dành thời gian ứng tuyển. ${reason} Chúc bạn sớm tìm được cơ hội phù hợp.`);
                    }}>
                        <option value="" disabled>Chọn mẫu hoặc tự viết phản hồi</option>
                        {rejectionReasons.map(([label, reason]) => <option key={label} value={reason}>{label}</option>)}
                    </select>
                </label>}
                <div>
                    <label htmlFor="applicant-feedback" className="text-sm font-medium">Phản hồi cho ứng viên <span aria-hidden="true" className="text-destructive">*</span></label>
                    <Textarea id="applicant-feedback" required rows={5} maxLength={2000} className="mt-2 min-h-28 max-h-48" value={text}
                        placeholder="Nhập nội dung phản hồi…" onChange={event => setText(event.target.value)} />
                    <p className="mt-1 text-right text-xs text-muted-foreground">{text.length}/2000</p>
                </div>
            </>}
            <p className="text-xs leading-5 text-muted-foreground">Ứng viên có thể đọc phản hồi trong lịch sử ứng tuyển và nhận qua thông báo, email tùy theo cài đặt. Không nhập ghi chú nội bộ.</p>
            {changed && <p role="alert" className="text-sm text-destructive">Hồ sơ đã thay đổi. Hãy đóng cửa sổ và kiểm tra lại trạng thái.</p>}
        </ModalContent>
    </Modal>;
}
