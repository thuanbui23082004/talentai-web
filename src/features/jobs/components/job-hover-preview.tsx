"use client";

import { useRef, useState, useSyncExternalStore, type ReactElement } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PreviewCard } from "@base-ui/react/preview-card";
import {
    BriefcaseBusiness,
    CalendarClock,
    GraduationCap,
    MapPin,
} from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { ApplicationDialog, useHasApplied } from "@/features/applications";
import { CandidateAction } from "@/features/auth";
import { formatDate, formatDeadline, formatSalaryRange } from "@/lib/utils";
import { JOB_LEVEL_LABELS, WORK_TYPE_LABELS, experienceLabel } from "../constants/labels";
import type { Job } from "../types";
import { getJobDetail } from "../services/jobs";
import { TextList } from "./job-text-list";

const narrowViewport = "(max-width: 640px)";
function subscribeToViewport(notify: () => void) {
    const media = window.matchMedia(narrowViewport);
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
}

export function JobHoverPreview({
    job,
    children,
    inModal = false,
}: {
    job: Job;
    children: ReactElement;
    inModal?: boolean;
}) {
    const narrow = useSyncExternalStore(subscribeToViewport, () => window.matchMedia(narrowViewport).matches, () => false);
    const [applying, setApplying] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const applied = useHasApplied(previewOpen ? job.id : undefined) || job.hasApplied;
    const detail = useQuery({ queryKey: ["jobs", "detail", job.id], queryFn: ({ signal }) => getJobDetail(job.id, signal), enabled: previewOpen, staleTime: 60_000 });
    const triggerRef = useRef<HTMLAnchorElement>(null);
    return (
        <>
            <PreviewCard.Root
                open={previewOpen && !applying}
                onOpenChange={setPreviewOpen}
            >
                <PreviewCard.Trigger
                    ref={triggerRef}
                    render={children}
                    delay={1700}
                    closeDelay={200}
                    tabIndex={0}
                    aria-label={`Xem nhanh: ${job.title}`}
                />
                <PreviewCard.Portal>
                    <div
                        aria-hidden="true"
                        data-preview-backdrop
                        className="pointer-events-none fixed inset-0 z-30 bg-foreground/35"
                    />
                    <PreviewCard.Positioner
                        side={narrow ? "bottom" : "right"}
                        align="center"
                        sideOffset={8}
                        positionMethod="fixed"
                        arrowPadding={20}
                        collisionPadding={{
                            top: 80,
                            right: 16,
                            bottom: 16,
                            left: 16,
                        }}
                        collisionAvoidance={{
                            side: "flip",
                            align: "shift",
                            fallbackAxisSide: narrow ? "none" : "end",
                        }}
                        className={`${inModal ? "z-[60]" : "z-40"} max-w-[calc(100vw-2rem)]`}
                    >
                        <PreviewCard.Arrow
                            data-job-preview-arrow
                            className="z-10 size-3 rotate-45 border-border bg-card data-[side=right]:-left-1.5 data-[side=right]:border-b data-[side=right]:border-l data-[side=left]:-right-1.5 data-[side=left]:border-t data-[side=left]:border-r data-[side=bottom]:-top-1.5 data-[side=bottom]:border-t data-[side=bottom]:border-l data-[side=top]:-bottom-1.5 data-[side=top]:border-r data-[side=top]:border-b"
                        />
                        <PreviewCard.Popup
                            aria-label="Xem nhanh công việc"
                            role="region"
                            className="max-h-[min(640px,calc(100dvh-6rem),var(--available-height))] w-[min(600px,calc(100vw-2rem),var(--available-width))] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-float outline-none sm:p-6"
                        >
                            <h2 className="text-xl leading-snug font-bold">
                                {job.title}
                            </h2>
                            <p className="mt-2 text-sm text-muted-foreground">
                                {job.company.name}
                            </p>
                            <p className="mt-5 text-xl font-bold text-primary">
                                {formatSalaryRange(job.salary, true)}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                                <span className="inline-flex items-center gap-1.5">
                                    <MapPin
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {job.location.city}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <BriefcaseBusiness
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {experienceLabel(job)}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <GraduationCap
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {job.experienceLevel
                                        ? experienceLabel(job)
                                        : JOB_LEVEL_LABELS[job.level]}
                                </span>
                                {job.applicationDeadline && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <CalendarClock
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        Hạn nộp:{" "}
                                        {formatDate(job.applicationDeadline)}
                                    </span>
                                )}
                            </div>
                            <p className="mt-4 text-sm font-medium text-primary">
                                {formatDeadline(job.applicationDeadline)}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-3">
                                <Button
                                    nativeButton={false}
                                    role="link"
                                    render={<Link prefetch={false} href={`/jobs/${job.id}`} />}
                                >
                                    Xem chi tiết
                                </Button>
                                <CandidateAction><Button
                                    variant="outline"
                                    disabled={
                                        job.status !== "open" || applied
                                    }
                                    onClick={() => {
                                        setPreviewOpen(false);
                                        setApplying(true);
                                    }}
                                >
                                    {applied
                                        ? "Đã ứng tuyển"
                                        : job.status !== "open"
                                          ? "Đã ngừng tuyển"
                                          : "Ứng tuyển"}
                                </Button></CandidateAction>
                            </div>
                            <div className="mt-5 space-y-4 border-t border-border pt-5 text-sm leading-relaxed">
                                <section>
                                    <h3 className="text-base font-semibold">
                                        Thông tin công việc
                                    </h3>
                                    <p className="mt-2">
                                        Hình thức:{" "}
                                        {WORK_TYPE_LABELS[job.workType]}
                                    </p>
                                    <p className="mt-1">
                                        Cấp bậc:{" "}
                                        {job.experienceLevel
                                            ? experienceLabel(job)
                                            : JOB_LEVEL_LABELS[job.level]}
                                    </p>
                                </section>
                                <section>
                                    <h3 className="text-base font-semibold">
                                        Kỹ năng
                                    </h3>
                                    {(detail.data?.skills ?? job.skills)?.length ? (
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {(detail.data?.skills ?? job.skills)?.map((skill) => (
                                                <Badge
                                                    key={skill}
                                                    variant="outline"
                                                >
                                                    {skill}
                                                </Badge>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="mt-2 text-muted-foreground">
                                            Chưa có thông tin kỹ năng.
                                        </p>
                                    )}
                                </section>
                                <section>
                                    <h3 className="text-base font-semibold">
                                        Mô tả công việc
                                    </h3>
                                    {detail.data?.description ? <div className="mt-2 text-muted-foreground"><TextList text={detail.data.description} heading="Mô tả công việc" /></div> : <p className="mt-2 text-muted-foreground">{detail.isPending ? "Đang tải mô tả…" : detail.isError ? "Không tải được mô tả công việc." : "Chưa có mô tả chi tiết."}</p>}
                                </section>
                                {detail.data?.requirements && <section><h3 className="text-base font-semibold">Yêu cầu ứng viên</h3><div className="mt-2 text-muted-foreground"><TextList text={detail.data.requirements} heading="Yêu cầu ứng viên" /></div></section>}
                            </div>
                        </PreviewCard.Popup>
                    </PreviewCard.Positioner>
                </PreviewCard.Portal>
            </PreviewCard.Root>
            <CandidateAction><ApplicationDialog
                job={job}
                open={applying}
                onOpenChange={setApplying}
                finalFocus={triggerRef}
            /></CandidateAction>
        </>
    );
}
