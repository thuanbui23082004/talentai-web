"use client";

import Image from "next/image";
import { CandidatePageTitle } from "@/components/layout/candidate/candidate-page-title";
import { PageDescription } from "@/components/shared/page-heading";
import Link from "next/link";
import {
    ArrowRight,
    BookmarkCheck,
    Send,
    Users,
} from "lucide-react";
import { ApplicationCard, useCandidateTracking } from "@/features/applications";
import { CandidateUpcomingInterviews, useCandidateInterviews, useInterviewClock } from '@/features/interviews';
import { useSavedJobCount } from "@/features/jobs";
import { Button, Card } from "@/components/ui";
import type { AuthUser } from "@/features/auth";
import { candidateDashboardMessages as copy } from "../messages";

function MiniChart({ line = false }: { line?: boolean }) {
    if (line)
        return (
            <svg
                viewBox="0 0 80 52"
                className="h-12 w-20 text-brand-bright"
                fill="none"
                aria-hidden="true"
            >
                <path
                    d="M5 45C13 13 17 31 25 27S37 4 45 9s11 6 15-2"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                />
                <path
                    d="M45 9s11 6 15-2"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    opacity=".15"
                />
            </svg>
        );
    return (
        <div className="flex h-12 items-end gap-2" aria-hidden="true">
            {[82, 52, 70, 90, 26].map((height, index) => (
                <span
                    key={index}
                    className="flex h-full w-1.5 items-end overflow-hidden rounded-full bg-secondary"
                >
                    <span
                        className="w-full rounded-full bg-primary"
                        style={{ height: `${height}%` }}
                    />
                </span>
            ))}
        </div>
    );
}

export function CandidateDashboard({ user }: { user: AuthUser }) {
    const applications = useCandidateTracking(1, undefined, 2);
    const interviews = useCandidateInterviews();
    const now = useInterviewClock();
    const savedJobs = useSavedJobCount();
    const pendingInvitations = interviews.data?.filter(
        (item) =>
            item.status === "scheduled" && item.invitationStatus === "pending" && Date.parse(item.endTime) > now,
    ).length;
    const applicationCount = applications.data?.meta.totalItems;

    return (
        <div className="candidate-page candidate-dashboard space-y-5">
            <header><CandidatePageTitle>Tổng quan</CandidatePageTitle><PageDescription>Theo dõi hồ sơ và hành trình tìm việc của bạn.</PageDescription></header>
            <section
                aria-labelledby="dashboard-greeting"
                className="relative isolate overflow-hidden rounded-2xl bg-[linear-gradient(110deg,#853de0,#6250ef_55%,#8278fa)] px-6 py-7 text-primary-foreground shadow-button sm:px-10 sm:py-8"
            >
                <div className="relative z-10 max-w-xl sm:pr-32 lg:pr-16 xl:pr-0">
                    <h2
                        id="dashboard-greeting"
                        className="text-2xl font-semibold tracking-tight sm:text-3xl"
                    >
                        Chào buổi sáng, {user.fullName}!
                    </h2>
                    <p className="mt-3 max-w-lg text-xs leading-6 text-white/90 sm:text-sm">
                        Khám phá các cơ hội việc làm phù hợp với kỹ năng và định
                        hướng của bạn.
                    </p>
                    <Button
                        nativeButton={false}
                        render={<Link href="/jobs" />}
                        variant="secondary"
                        className="mt-5 border-0 bg-card px-6 font-medium hover:bg-secondary"
                    >
                        Khám phá việc làm ngay
                    </Button>
                </div>
                <Image
                    src="/images/image 16.png"
                    alt=""
                    width={599}
                    height={695}
                    priority
                    className="pointer-events-none absolute -right-3 -bottom-12 hidden h-64 w-56 object-contain sm:block lg:right-4 xl:right-10 xl:-bottom-16 xl:h-80 xl:w-64"
                />
            </section>

            <div
                className="grid gap-4 sm:grid-cols-3"
                aria-label="Hoạt động ứng viên"
            >
                <Card className="flex min-h-25 items-center justify-between gap-4 border-0 px-6 py-5 shadow-none">
                    <div>
                        <p className="text-xs text-muted-foreground">
                            Đã ứng tuyển
                        </p>
                        <p
                            className="mt-1 text-3xl font-semibold tracking-tight text-brand-deep"
                            aria-busy={applications.isPending}
                        >
                            {applications.isPending
                                ? "…"
                                : (applicationCount ?? "—")}
                        </p>
                    </div>
                    <MiniChart />
                </Card>
                <Card role="group" aria-label={copy.savedJobs} className="flex min-h-25 items-center gap-4 border-0 px-5 py-5 shadow-none">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary/60 text-primary">
                        <BookmarkCheck className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                        <p className="text-xs text-muted-foreground">
                            {copy.savedJobs}
                        </p>
                        <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-deep" aria-busy={savedJobs.isPending}>
                            {savedJobs.isPending ? "…" : savedJobs.isError ? "—" : (savedJobs.data ?? "—")}
                        </p>
                        <Link href="/candidate/saved-jobs" aria-label={copy.viewSavedJobsLabel} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline sm:min-h-6">
                            {copy.viewSavedJobs}
                            <ArrowRight className="size-3" aria-hidden="true" />
                        </Link>
                    </div>
                </Card>
                <Card className="flex min-h-25 items-center gap-4 border-0 px-5 py-5 shadow-none">
                    <span className="candidate-dashboard-icon flex size-11 shrink-0 items-center justify-center rounded-full text-white">
                        <Users className="size-5" aria-hidden="true" />
                    </span>
                    <div className="flex-1">
                        <p className="text-xs text-muted-foreground">
                            Lời mời chờ phản hồi
                        </p>
                        <p
                            className="mt-1 text-3xl font-semibold tracking-tight text-brand-deep"
                            aria-busy={interviews.isPending}
                        >
                            {interviews.isPending
                                ? "…"
                                : (pendingInvitations ?? "—")}
                        </p>
                    </div>
                    <span className="hidden xl:block">
                        <MiniChart line />
                    </span>
                </Card>
            </div>
            <CandidateUpcomingInterviews />
            {(applications.isError || interviews.isError || savedJobs.isError) && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
                >
                    <span>Chưa tải được một số thống kê.</span>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            if (applications.isError)
                                void applications.refetch();
                            if (interviews.isError) void interviews.refetch();
                            if (savedJobs.isError) void savedJobs.refetch();
                        }}
                    >
                        Thử lại
                    </Button>
                </div>
            )}

            <section
                aria-labelledby="recent-applications"
                className="rounded-2xl border border-border/60 bg-card p-4 sm:p-6"
            >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <h2
                        id="recent-applications"
                        className="flex items-center gap-2 text-base font-semibold"
                    >
                        <Send
                            className="size-5 text-primary"
                            aria-hidden="true"
                        />
                        Việc làm ứng tuyển gần đây
                    </h2>
                    <Link
                        href="/candidate/applications"
                        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline"
                    >
                        Xem tất cả{" "}
                        <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                </div>
                {applications.isPending ? (
                    <p role="status" className="py-6 text-center text-sm text-muted-foreground">
                        Đang tải hồ sơ ứng tuyển…
                    </p>
                ) : applications.data?.items.length ? (
                    <div className="grid gap-4 md:grid-cols-2">
                        {applications.data.items.map(application => (
                            <ApplicationCard key={application.id} application={application} />
                        ))}
                    </div>
                ) : applications.isError ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                        Chưa tải được hồ sơ ứng tuyển.
                    </p>
                ) : (
                    <div className="rounded-xl bg-secondary/30 p-6 text-center text-sm">
                        <p>Bạn chưa ứng tuyển việc làm nào.</p>
                        <Link href="/jobs" className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline">
                            Khám phá việc làm <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                    </div>
                )}
            </section>
        </div>
    );
}
