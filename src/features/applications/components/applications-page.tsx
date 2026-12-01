"use client";
import { PageDescription } from "@/components/shared/page-heading";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
    ArrowRight,
    BriefcaseBusiness,
    CalendarDays,
    CheckCheck,
    FileText,
    RefreshCw,
} from "lucide-react";
import { CandidatePageTitle } from "@/components/layout/candidate/candidate-page-title";
import { EmptyState } from "@/components/shared/empty-state";
import { FeedbackState } from "@/components/shared/feedback-state";
import { LoadingState } from "@/components/shared/loading-state";
import {
    Badge,
    Button,
    Pagination,
    Tabs,
    TabsList,
    TabsTrigger,
    buttonVariants,
} from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { trackingStatusLabels } from "../candidate-tracking-status";
import { useCandidateTracking } from "../hooks/use-candidate-tracking";
import type {
    CandidateTracking,
    CandidateTrackingStatus,
} from "../services/candidate-tracking";

const filters: {
    value: string;
    label: string;
    status?: CandidateTrackingStatus;
}[] = [
    { value: "all", label: "Tất cả" },
    { value: "submitted", label: "Đã nộp", status: "submitted" },
    { value: "reviewing", label: "Đang xem xét", status: "reviewing" },
    { value: "shortlisted", label: "Danh sách chọn", status: "shortlisted" },
    {
        value: "interview_scheduled",
        label: "Phỏng vấn",
        status: "interview_scheduled",
    },
    { value: "offered", label: "Đề nghị", status: "offered" },
    { value: "hired", label: "Đã tuyển dụng", status: "hired" },
    { value: "rejected", label: "Chưa phù hợp", status: "rejected" },
    { value: "withdrawn", label: "Đã rút", status: "withdrawn" },
];

const statusVariants = {
    submitted: "new",
    reviewing: "remote",
    shortlisted: "default",
    interview_scheduled: "default",
    offered: "new",
    hired: "new",
    rejected: "neutral",
    withdrawn: "neutral",
} as const satisfies Record<CandidateTrackingStatus, string>;

function ApplicationCard({ application }: { application: CandidateTracking }) {
    const [logoFailed, setLogoFailed] = useState(false);
    return (
        <article className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card transition-[border-color,box-shadow] before:absolute before:inset-y-5 before:left-0 before:w-1 before:rounded-r-full before:bg-primary/50 hover:border-primary/30 hover:shadow-float motion-reduce:transition-none">
            <div className="flex min-w-0 items-start gap-3 p-5">
                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-card p-1.5 text-primary sm:size-16">
                    {application.companyLogoUrl && !logoFailed ? (
                        <Image
                            src={application.companyLogoUrl}
                            alt={`Logo ${application.companyName ?? "công ty"}`}
                            width={72}
                            height={72}
                            unoptimized
                            className="max-h-full max-w-full object-contain"
                            onError={() => setLogoFailed(true)}
                        />
                    ) : (
                        <BriefcaseBusiness
                            aria-hidden="true"
                            className="size-6"
                        />
                    )}
                </span>
                <div className="min-w-0 flex-1">
                    <h2
                        className="line-clamp-2 text-sm font-semibold leading-5"
                        title={application.jobTitle ?? undefined}
                    >
                        {application.jobTitle ?? "Tin tuyển dụng"}
                    </h2>
                    {application.companyName && (
                        <p
                            className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground"
                            title={application.companyName}
                        >
                            {application.companyName}
                        </p>
                    )}
                </div>
            </div>
            <section
                aria-label="Hồ sơ ứng tuyển"
                className="mx-5 mb-4 mt-auto space-y-3 rounded-xl bg-secondary/50 p-4"
            >
                <div className="text-sm font-medium">Hồ sơ ứng tuyển</div>
                <p className="flex items-start gap-2 text-[13px] leading-5">
                    <CalendarDays
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    />
                    <span>
                        Đã ứng tuyển:{" "}
                        <time
                            dateTime={application.appliedAt}
                            className="tabular-nums"
                        >
                            {formatDate(application.appliedAt)}
                        </time>
                    </span>
                </p>
                <p className="flex min-w-0 items-center gap-2 text-[13px] leading-5">
                    <FileText
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                    />
                    <span
                        className="min-w-0 truncate"
                        title={application.resumeFileName ?? undefined}
                    >
                        CV đã gửi:{" "}
                        {application.resumeFileName ?? "CV đã ứng tuyển"}
                    </span>
                </p>
            </section>
            <footer className="mx-5 mb-4 flex items-center justify-between gap-3">
                <Badge
                    variant={statusVariants[application.status]}
                    className="min-w-0 px-2.5 py-2 text-xs leading-5"
                >
                    {trackingStatusLabels[application.status]}
                </Badge>
                <Link
                    href={`/candidate/applications/${application.id}`}
                    prefetch={false}
                    aria-label={`Xem tiến trình: ${application.jobTitle ?? "Tin tuyển dụng"}`}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2 text-xs font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
                >
                    Xem tiến trình{" "}
                    <ArrowRight
                        aria-hidden="true"
                        className="size-4 shrink-0"
                    />
                </Link>
            </footer>
        </article>
    );
}

export function ApplicationsPage() {
    const params = useSearchParams();
    const pathname = usePathname();
    const router = useRouter();
    const selectedFilter =
        filters.find((filter) => filter.value === params.get("tab")) ??
        filters[0];
    const rawPage = Number(params.get("page"));
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const query = useCandidateTracking(page, selectedFilter.status);

    function updateQuery(nextPage: number, filter = selectedFilter) {
        const next = new URLSearchParams();
        if (filter.value !== "all") next.set("tab", filter.value);
        if (nextPage > 1) next.set("page", String(nextPage));
        router.replace(`${pathname}${next.size ? `?${next}` : ""}`, {
            scroll: false,
        });
    }

    return (
        <div className="candidate-page space-y-6">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                    <div className="min-w-0">
                        <CandidatePageTitle>
                            Việc làm đã ứng tuyển
                        </CandidatePageTitle>
                        <PageDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            Theo dõi hồ sơ đã gửi và cập nhật tiến trình tuyển
                            dụng tại một nơi.
                        </PageDescription>
                    </div>
                </div>
                <Button
                    variant="outline"
                    disabled={query.isFetching}
                    onClick={() => query.refetch()}
                >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Làm mới
                </Button>
            </header>
            <Tabs
                value={selectedFilter.value}
                onValueChange={(value) => {
                    const filter = filters.find((item) => item.value === value);
                    if (filter) updateQuery(1, filter);
                }}
            >
                <TabsList
                    aria-label="Lọc hồ sơ theo trạng thái"
                    className="w-full flex-nowrap justify-start gap-1 overflow-x-auto rounded-none border-0 border-b border-border bg-transparent p-0"
                >
                    {filters.map((filter) => (
                        <TabsTrigger
                            key={filter.value}
                            value={filter.value}
                            className="min-h-11 shrink-0 rounded-none border-b-2 border-transparent px-3 text-xs data-active:border-primary data-active:bg-transparent data-active:shadow-none sm:px-4 sm:text-sm"
                        >
                            {filter.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
            </Tabs>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                    {query.data?.meta.totalItems ?? "—"} hồ sơ
                </p>
            </div>
            {query.isPending ? (
                <LoadingState title="Đang tải hồ sơ ứng tuyển" />
            ) : query.isError ? (
                <FeedbackState
                    kind="error"
                    title="Không thể tải hồ sơ ứng tuyển"
                    description="Vui lòng thử lại để xem các cập nhật mới nhất."
                    action={
                        <Button
                            variant="outline"
                            onClick={() => query.refetch()}
                        >
                            Thử lại
                        </Button>
                    }
                />
            ) : query.data.items.length === 0 ? (
                <EmptyState
                    title="Chưa có hồ sơ trong mục này"
                    description="Bạn có thể khám phá việc làm phù hợp và nộp hồ sơ ngay trên trang tin tuyển dụng."
                    action={
                        <Link href="/jobs" className={buttonVariants()}>
                            Khám phá việc làm
                        </Link>
                    }
                />
            ) : (
                <>
                    <div
                        aria-busy={query.isFetching}
                        className={`grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}
                    >
                        {query.data.items.map((item) => (
                            <ApplicationCard key={item.id} application={item} />
                        ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/60 bg-card px-4 py-3">
                        <p className="text-xs text-muted-foreground">
                            Hiển thị{" "}
                            <strong className="text-foreground">
                                {(page - 1) * 6 + 1}–
                                {Math.min(page * 6, query.data.meta.totalItems)}
                            </strong>{" "}
                            trong {query.data.meta.totalItems} hồ sơ
                        </p>
                        <Pagination
                            page={page}
                            totalPages={query.data.meta.totalPages}
                            disabled={query.isPlaceholderData}
                            onPageChange={(nextPage) => updateQuery(nextPage)}
                        />
                    </div>
                </>
            )}
            <p className="flex items-start justify-center gap-2 text-center text-xs leading-5 text-muted-foreground">
                <CheckCheck className="mt-0.5 size-3.5 shrink-0" />
                Theo dõi thông báo để không bỏ lỡ phản hồi từ nhà tuyển dụng.
            </p>
        </div>
    );
}
