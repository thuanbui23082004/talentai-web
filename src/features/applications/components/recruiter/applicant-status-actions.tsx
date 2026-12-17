"use client";
import { ApplicantStatusReview, type StatusChange } from "./applicant-status-review";

import { useState } from "react";
import { Button, useToast } from "@/components/ui";
import { JOB_APPLICANT_TRANSITIONS } from "@/lib/api/job-applicant-transitions";
import { JOB_APPLICANT_STATUS_LABELS, jobApplicantStatusError } from "../../job-applicant-messages";
import { useJobPipelineMove } from "../../hooks/use-job-pipeline";
import type { JobApplicant } from "../../types";
import { ApplicantInterviewDialog } from './applicant-interview-dialog';

const ACTION_LABELS: Partial<Record<JobApplicant['status'], string>> = {
    reviewing: "Xem xét hồ sơ", shortlisted: "Đưa vào danh sách chọn",
    interview_scheduled: "Chuyển sang phỏng vấn", offered: "Gửi đề nghị",
    hired: "Đánh dấu đã tuyển", rejected: "Từ chối hồ sơ",
};

const COMPACT_ACTION_LABELS: Partial<Record<JobApplicant['status'], string>> = {
    reviewing: 'Xem xét', shortlisted: 'Danh sách chọn', interview_scheduled: 'Phỏng vấn',
    offered: 'Đề nghị', hired: 'Đã tuyển', rejected: 'Từ chối',
};

export function ApplicantStatusActions({ applicant, onUpdated, compact = false }: { applicant: JobApplicant; onUpdated: () => void; compact?: boolean }) {
    const move = useJobPipelineMove(applicant.jobId);
    const { toast } = useToast();
    const [change, setChange] = useState<StatusChange | null>(null);
    const [booking, setBooking] = useState(false);
    const targets = JOB_APPLICANT_TRANSITIONS[applicant.status];

    function updateStatus(change: StatusChange, note: string) {
        setChange(null);
        move.mutate({ id: applicant.id, values: { status: change.status, version: change.applicant.version, note } }, {
            onSuccess: () => { toast({ title: 'Đã cập nhật trạng thái hồ sơ.' }); },
            onError: error => toast({ title: 'Chưa thể đổi trạng thái', description: jobApplicantStatusError(error), variant: 'error' }),
            onSettled: onUpdated,
        });
    }

    return <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-primary">{JOB_APPLICANT_STATUS_LABELS[applicant.status]}</span>
            {targets.map(status => <Button key={status} size="sm" className="min-h-11 sm:min-h-9" aria-label={ACTION_LABELS[status]} variant={status === "rejected" ? "outline" : "default"} disabled={move.isPending} onClick={() => {
                if (status === "interview_scheduled") setBooking(true);
                else setChange({ applicant, status });
            }}>{(compact ? COMPACT_ACTION_LABELS[status] : ACTION_LABELS[status]) || JOB_APPLICANT_STATUS_LABELS[status]}</Button>)}
        </div>
        {change && <ApplicantStatusReview change={change} current={applicant} disabled={move.isPending}
            onClose={() => setChange(null)} onConfirm={note => updateStatus(change, note)} />}
        {booking && <ApplicantInterviewDialog applicant={applicant} close={() => { setBooking(false); onUpdated(); }} />}
    </div>;
}
