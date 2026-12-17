"use client";
import { ApplicantStatusReview, type StatusChange } from "./applicant-status-review";
import { PageTitle } from "@/components/shared/page-heading";
import { useToast } from '@/components/ui/toast';

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import {
    DndContext,
    DragOverlay,
    MouseSensor,
    TouchSensor,
    useSensor,
    useSensors,
    useDroppable,
    pointerWithin,
} from "@dnd-kit/core";
import {
    ArrowLeft,
    ArrowDownUp,
    BriefcaseBusiness,
    Inbox,
    RotateCcw,
    Search,
    X,
} from "lucide-react";
import { Alert, Button, Input, Select, Skeleton } from "@/components/ui";
import { useRecruiterJobs } from "@/features/jobs";
import { JOB_APPLICANT_TRANSITIONS } from "@/lib/api/job-applicant-transitions";
import {
    useJobPipeline,
    useJobPipelineMove,
} from "../../hooks/use-job-pipeline";
import {
    JOB_APPLICANT_STATUS_LABELS,
    jobApplicantStatusError,
    JOB_PIPELINE_COPY as copy,
} from "../../job-applicant-messages";
import {
    filterJobPipeline,
    JOB_PIPELINE_STAGES as STAGES,
} from "../../job-pipeline-view";
import type { JobApplicant } from "../../types";
import { JobPipelineCard } from "./job-pipeline-card";
import { JobApplicantCvDialog } from "./job-applicant-cv-dialog";
import { ApplicantInterviewDialog } from './applicant-interview-dialog';
import "./recruiter-pipeline.css";
import "./job-pipeline-board.css";
type Status = JobApplicant["status"];
function PipelineColumn({
    stage,
    items,
    disabled,
    dragging,
    onMove,
    onCv,
    searching,
}: {
    stage: Status;
    items: JobApplicant[];
    disabled: boolean;
    dragging: JobApplicant | null;
    onMove: (item: JobApplicant, target: Status) => void;
    onCv: (item: JobApplicant) => void;
    searching: boolean;
}) {
    const allowed =
        !disabled &&
        !!dragging &&
        JOB_APPLICANT_TRANSITIONS[dragging.status].includes(stage);
    const { setNodeRef, isOver } = useDroppable({
        id: stage,
        disabled: !allowed,
    });
    return (
        <section
            ref={setNodeRef}
            data-stage={stage}
            aria-label={JOB_APPLICANT_STATUS_LABELS[stage]}
            className={`pipeline-column ${isOver ? "pipeline-column-over" : ""}`}
        >
            <header className="pipeline-column-heading">
                <h2>{JOB_APPLICANT_STATUS_LABELS[stage]}</h2>
                <span>{items.length}</span>
            </header>
            <div className="pipeline-column-cards">
                {items.map((item) => (
                    <JobPipelineCard
                        key={item.id}
                        item={item}
                        disabled={disabled}
                        onMove={onMove}
                        onCv={onCv}
                    />
                ))}
                {!items.length && (
                    <div className="job-pipeline-empty">
                        <span>
                            <Inbox size={15} aria-hidden="true" />
                        </span>
                        <strong>
                            {searching ? copy.noResults : copy.empty}
                        </strong>
                        <p>{searching ? copy.noResultsHint : `Kéo thẻ vào cột “${JOB_APPLICANT_STATUS_LABELS[stage]}”`}</p>
                    </div>
                )}
            </div>
        </section>
    );
}
function JobPipelineBoard({
    jobId,
    search,
}: {
    jobId: string;
    search: string;
}) {
    const query = useJobPipeline(jobId);
    const mutation = useJobPipelineMove(jobId);
    const [dragging, setDragging] = useState<JobApplicant | null>(null);
    const [activeCv, setActiveCv] = useState<JobApplicant | null>(null);
    const [booking, setBooking] = useState<JobApplicant | null>(null);
    const [change, setChange] = useState<StatusChange | null>(null);
    const [optimisticMove, setOptimisticMove] = useState<{ id: string; status: Status } | null>(null);
    const { toast } = useToast();
    const sensors = useSensors(
        useSensor(MouseSensor, {
            activationConstraint: {
                distance: 6,
            },
        }),
        useSensor(TouchSensor, {
            activationConstraint: {
                delay: 200,
                tolerance: 8,
            },
        }),
    );
    // Keep the temporary move separate from server versions, so a background
    // read cannot pull the card back while its status update is still pending.
    const items = (query.data ?? []).map(item =>
        item.id === optimisticMove?.id ? { ...item, status: optimisticMove.status } : item,
    );
    const visibleItems = filterJobPipeline(items, search);
    const saving = optimisticMove !== null || mutation.isPending;
    const disabled = saving || query.isFetching;
    function move(item: JobApplicant, status: Status) {
        if (
            disabled ||
            !JOB_APPLICANT_TRANSITIONS[item.status].includes(status)
        )
            return;
        if (status === 'interview_scheduled') { setBooking(item); return; }
        setChange({ applicant: item, status });
    }
    function commit({ applicant: item, status }: StatusChange, note: string) {
        setChange(null);
        setOptimisticMove({ id: item.id, status });
        mutation.mutate(
            {
                id: item.id,
                values: {
                    status,
                    version: item.version,
                    note,
                },
            },
            {
                onSuccess: (saved) => {
                    setOptimisticMove(null);
                    toast({ title: `Đã chuyển ${saved.fullName || "ứng viên"} sang “${JOB_APPLICANT_STATUS_LABELS[saved.status]}”.` });
                },
                onError: (error) => {
                    setOptimisticMove(null);
                    toast({ variant: 'error', title: jobApplicantStatusError(error) });
                },
            },
        );
    }
    if (query.isPending)
        return (
            <div
                className="job-pipeline-loading"
                role="status"
                aria-label="Đang tải hồ sơ ứng tuyển"
            >
                <Skeleton className="mb-5 h-8 w-full rounded-lg" />
                <div className="job-pipeline-loading-columns">
                    {Array.from({ length: 4 }, (_, index) => (
                        <Skeleton key={index} className="h-80 rounded-2xl" />
                    ))}
                </div>
            </div>
        );
    if (query.isError)
        return (
            <Alert
                variant="error"
                title="Không tải được hồ sơ của tin tuyển dụng này"
            >
                <Button variant="outline" onClick={() => void query.refetch()}>
                    Thử lại
                </Button>
            </Alert>
        );
    return (
        <>
            <div className="job-pipeline-board-heading">
                <div>
                    <p><ArrowDownUp size={14} aria-hidden="true" />{copy.dragHint}</p>
                </div>
                <div>
                    <span className="job-pipeline-result-count" role="status">
                        {saving ? "Đang lưu…" : search.trim()
                            ? `${visibleItems.length}/${items.length} hồ sơ`
                            : `${items.length} hồ sơ`}
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => void query.refetch()}
                    >
                        <RotateCcw size={15} aria-hidden="true" />
                        {copy.refresh}
                    </Button>
                </div>
            </div>
            {!items.length && (
                <p className="pipeline-notice">
                    Chưa có ứng viên ứng tuyển vào tin này.
                </p>
            )}
            <DndContext
                id="job-applicant-pipeline"
                sensors={sensors}
                collisionDetection={pointerWithin}
                accessibility={{
                    screenReaderInstructions: {
                        draggable:
                            "Dùng mục Chuyển trạng thái trên thẻ để di chuyển hồ sơ bằng bàn phím.",
                    },
                }}
                onDragStart={({ active }) => {
                    setDragging(
                        items.find((item) => item.id === active.id) ?? null,
                    );
                }}
                onDragCancel={() => setDragging(null)}
                onDragEnd={({ over }) => {
                    const target = STAGES.find((stage) => stage === over?.id);
                    if (dragging && target) move(dragging, target);
                    setDragging(null);
                }}
            >
                <div
                    className="pipeline-board-scroll"
                    role="region"
                    aria-label="Bảng theo dõi ứng viên"
                    tabIndex={0}
                    aria-busy={disabled}
                >
                    <div className="pipeline-board job-pipeline-board">
                        {STAGES.map((stage) => (
                            <PipelineColumn
                                key={stage}
                                stage={stage}
                                items={visibleItems.filter(
                                    (item) => item.status === stage,
                                )}
                                searching={!!search.trim()}
                                disabled={disabled}
                                dragging={dragging}
                                onMove={move}
                                onCv={setActiveCv}
                            />
                        ))}
                    </div>
                </div>
                <DragOverlay dropAnimation={null}>
                    {dragging && (
                        <article className="pipeline-card pipeline-drag-preview">
                            <strong>{dragging.fullName || "Ứng viên"}</strong>
                            <p>{dragging.email}</p>
                        </article>
                    )}
                </DragOverlay>
            </DndContext>
            {activeCv && (
                <JobApplicantCvDialog
                    item={activeCv}
                    onClose={() => setActiveCv(null)}
                />
            )}
            {change && <ApplicantStatusReview change={change} disabled={disabled}
                current={items.find(item => item.id === change.applicant.id)}
                onClose={() => setChange(null)} onConfirm={note => commit(change, note)} />}
            {booking && <ApplicantInterviewDialog applicant={booking} close={() => setBooking(null)} />}
        </>
    );
}
export function RecruiterPipeline() {
    const router = useRouter();
    const params = useSearchParams();
    const jobId = params.get("jobId") ?? "";
    const [jobPage, setJobPage] = useState(1);
    const [search, setSearch] = useState("");
    const jobs = useRecruiterJobs({
        page: jobPage,
        pageSize: 100,
    });
    useEffect(() => {
        if (jobId || !jobs.isSuccess || !jobs.data.items.length) return;
        router.replace(
            `/recruiter/candidates/pipeline?jobId=${jobs.data.items[0].id}`,
            { scroll: false },
        );
    }, [jobId, jobs.isSuccess, jobs.data, router]);
    const valid = z.uuid().safeParse(jobId).success;
    const options = [
        {
            value: "",
            label: "Chọn tin tuyển dụng",
        },
        ...(jobs.data?.items ?? []).map((job) => ({
            value: job.id,
            label: job.title,
        })),
    ];
    if (valid && !options.some((option) => option.value === jobId))
        options.push({
            value: jobId,
            label: "Tin tuyển dụng đang chọn",
        });
    return (
        <div className="pipeline-page job-pipeline-page">
            <header className="pipeline-page-heading">
                <div className="job-pipeline-title">
                    <nav className="job-pipeline-breadcrumb" aria-label="Đường dẫn">
                        <Link href="/recruiter/candidates">Tuyển dụng</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">Quản lý quy trình (Pipeline)</span>
                    </nav>
                    <PageTitle>{copy.heading}</PageTitle>
                </div>
                <Link
                    className="pipeline-back"
                    href={`/recruiter/candidates${valid ? `?jobId=${jobId}` : ""}`}
                >
                    <ArrowLeft size={16} aria-hidden="true" />
                    Quay lại ứng viên
                </Link>
            </header>
            <section
                className="job-pipeline-filter"
                aria-label="Chọn tin tuyển dụng"
            >
                <div className="job-pipeline-job-picker">
                    <span>
                        <BriefcaseBusiness size={16} aria-hidden="true" />
                        Tin tuyển dụng
                    </span>
                    <Select
                        aria-label="Tin tuyển dụng"
                        options={options}
                        value={valid ? jobId : ""}
                        disabled={jobs.isPending}
                        onValueChange={(value) => {
                            setSearch("");
                            router.push(
                                `/recruiter/candidates/pipeline${value ? `?jobId=${value}` : ""}`,
                                {
                                    scroll: false,
                                },
                            );
                        }}
                    />
                </div>
                <div className="job-pipeline-search">
                    <label htmlFor="job-pipeline-search"><Search size={14} aria-hidden="true" />Tìm kiếm hồ sơ</label>
                    <div>
                        <Input
                            id="job-pipeline-search"
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={copy.searchPlaceholder}
                            aria-label={copy.search}
                            disabled={!valid}
                        />
                        {search && (
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Xóa tìm kiếm"
                                onClick={() => setSearch("")}
                            >
                                <X size={15} aria-hidden="true" />
                            </Button>
                        )}
                    </div>
                </div>
                {(jobs.data?.meta.totalPages ?? 0) > 1 && (
                    <div className="job-pipeline-job-pages">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={jobs.isFetching || jobPage <= 1}
                            onClick={() => setJobPage((page) => page - 1)}
                        >
                            Tin trang trước
                        </Button>
                        <span>
                            Trang {jobPage}/{jobs.data?.meta.totalPages}
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={
                                jobs.isFetching ||
                                jobPage >= (jobs.data?.meta.totalPages ?? 1)
                            }
                            onClick={() => setJobPage((page) => page + 1)}
                        >
                            Tin trang sau
                        </Button>
                    </div>
                )}
                {jobs.isError && (
                    <Alert
                        variant="error"
                        title="Không tải được tin tuyển dụng"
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
            {valid ? (
                <JobPipelineBoard key={jobId} jobId={jobId} search={search} />
            ) : (
                <p role="status" className="pipeline-notice">
                    Vui lòng chọn tin tuyển dụng để xem bảng theo dõi ứng viên.
                </p>
            )}
        </div>
    );
}
