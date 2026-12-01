"use client";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";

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
    BriefcaseBusiness,
    CalendarDays,
    CheckCheck,
    CircleCheck,
    FileText,
    Inbox,
    MailCheck,
    RotateCcw,
    Search,
    Star,
    UsersRound,
    UserRoundMinus,
    X,
} from "lucide-react";
import { Alert, Button, Input, Select, Skeleton } from "@/components/ui";
import { useRecruiterJobs } from "@/features/jobs";
import { ApiError } from "@/lib/api/errors";
import { JOB_APPLICANT_TRANSITIONS } from "@/lib/api/job-applicant-transitions";
import {
    useJobPipeline,
    useJobPipelineMove,
} from "../../hooks/use-job-pipeline";
import {
    JOB_APPLICANT_STATUS_LABELS,
    JOB_PIPELINE_COPY as copy,
} from "../../job-applicant-messages";
import {
    filterJobPipeline,
    jobPipelineCounts,
    JOB_PIPELINE_STAGES as STAGES,
} from "../../job-pipeline-view";
import type { JobApplicant } from "../../types";
import { JobPipelineCard } from "./job-pipeline-card";
import { JobApplicantCvDialog } from "./job-applicant-cv-dialog";
import "./recruiter-pipeline.css";
import "./job-pipeline-board.css";
type Status = JobApplicant["status"];
const STAGE_ICONS = {
    submitted: FileText,
    reviewing: Search,
    shortlisted: Star,
    interview_scheduled: CalendarDays,
    offered: MailCheck,
    hired: CheckCheck,
    rejected: UserRoundMinus,
    withdrawn: Inbox,
};
const SUMMARY_STAGES = [
    "submitted",
    "reviewing",
    "shortlisted",
    "interview_scheduled",
] as const;

function PipelineSummary({ items }: { items: JobApplicant[] }) {
    const counts = jobPipelineCounts(items);
    return (
        <section
            className="job-pipeline-summary"
            aria-label="Thống kê hồ sơ ứng viên"
        >
            <article className="job-pipeline-summary-total">
                <span className="job-pipeline-stat-icon">
                    <UsersRound aria-hidden="true" />
                </span>
                <div>
                    <p>{copy.total}</p>
                    <strong>{items.length}</strong>
                </div>
                <UsersRound
                    className="job-pipeline-stat-art"
                    aria-hidden="true"
                />
            </article>
            {SUMMARY_STAGES.map((stage) => {
                const Icon = STAGE_ICONS[stage];
                return (
                    <article key={stage} data-stage={stage}>
                        <span className="job-pipeline-stat-icon">
                            <Icon aria-hidden="true" />
                        </span>
                        <div>
                            <p>{JOB_APPLICANT_STATUS_LABELS[stage]}</p>
                            <strong>{counts[stage]}</strong>
                        </div>
                    </article>
                );
            })}
        </section>
    );
}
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
    const Icon = STAGE_ICONS[stage];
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
                            <Icon size={28} aria-hidden="true" />
                            <CircleCheck size={15} aria-hidden="true" />
                        </span>
                        <strong>
                            {searching ? copy.noResults : copy.empty}
                        </strong>
                        <p>{searching ? copy.noResultsHint : copy.emptyHint}</p>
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
    const [notice, setNotice] = useState("");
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
    const items = query.data ?? [];
    const visibleItems = filterJobPipeline(items, search);
    const disabled = mutation.isPending || query.isFetching;
    function move(item: JobApplicant, status: Status) {
        if (
            disabled ||
            !JOB_APPLICANT_TRANSITIONS[item.status].includes(status)
        )
            return;
        setNotice("");
        mutation.mutate(
            {
                id: item.id,
                values: {
                    status,
                    version: item.version,
                },
            },
            {
                onSuccess: (saved) =>
                    setNotice(
                        `Đã chuyển ${saved.fullName || "ứng viên"} sang “${JOB_APPLICANT_STATUS_LABELS[saved.status]}”.`,
                    ),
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
                <div className="job-pipeline-summary">
                    {Array.from({ length: 5 }, (_, index) => (
                        <Skeleton key={index} className="h-24 rounded-2xl" />
                    ))}
                </div>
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
            <PipelineSummary items={items} />
            <div className="job-pipeline-board-heading">
                <div>
                    <h2>
                        {copy.board}
                        <span>{copy.stages}</span>
                    </h2>
                    <p>{copy.dragHint}</p>
                </div>
                <div>
                    <span className="job-pipeline-result-count" role="status">
                        {search.trim()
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
            {mutation.isPending && (
                <p role="status" className="pipeline-notice">
                    Đang cập nhật trạng thái hồ sơ…
                </p>
            )}
            {notice && (
                <p role="status" className="pipeline-notice">
                    {notice}
                </p>
            )}
            {mutation.isError && (
                <Alert
                    variant="error"
                    title={
                        mutation.error instanceof ApiError &&
                        mutation.error.status === 409
                            ? "Hồ sơ đã thay đổi hoặc không thể chuyển sang bước này. Bảng đã được tải lại."
                            : "Chưa xác nhận được cập nhật. Kiểm tra trạng thái trước khi thử lại."
                    }
                >
                    <Button
                        variant="outline"
                        disabled={query.isFetching}
                        onClick={() => void query.refetch()}
                    >
                        Tải lại bảng
                    </Button>
                </Alert>
            )}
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
                    setNotice("");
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
                    <div>
                        <PageTitle>{copy.heading}</PageTitle>
                        <PageDescription>{copy.description}</PageDescription>
                    </div>
                </div>
                <Link
                    className="pipeline-back"
                    href={`/recruiter/candidates${valid ? `?jobId=${jobId}` : ""}`}
                >
                    <ArrowLeft size={16} />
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
                    <label htmlFor="job-pipeline-search">Tìm kiếm hồ sơ</label>
                    <div>
                        <Search size={17} aria-hidden="true" />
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
