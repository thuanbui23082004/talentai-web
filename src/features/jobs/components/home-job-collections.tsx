"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Flame,
    ListFilter,
} from "lucide-react";
import { Button, Select } from "@/components/ui";
import { LoadingState } from "@/components/shared/loading-state";
import { EmptyState } from "@/components/shared/empty-state";
import { FeedbackState } from "@/components/shared/feedback-state";
import { useJobs } from "../hooks/use-jobs";
import { JOB_LOCATIONS } from "../constants/search-options";
import { homeJobMessages } from "../constants/messages";
import type { JobSearchResponse } from "../types";
import { JobCard } from "./job-card";

function Collection({
    id,
    title,
    hotOnly,
    initialJobs,
}: {
    id: string;
    title: string;
    hotOnly?: boolean;
    initialJobs?: JobSearchResponse;
}) {
    const [city, setCity] = useState("");
    const tabsRef = useRef<HTMLDivElement>(null);
    const { data, isPending, isPlaceholderData, isError, refetch } = useJobs(
        { pageSize: 6, hotOnly, city: city || undefined },
        city ? undefined : initialJobs,
    );
    const jobs = data?.items ?? [];
    const emptyTitle = hotOnly ? homeJobMessages.emptyHot : homeJobMessages.empty;
    const searchParams = new URLSearchParams();
    if (hotOnly) searchParams.set("hotOnly", "true");
    if (city) searchParams.set("city", city);
    const moreHref = searchParams.size ? `/jobs?${searchParams}` : "/jobs";
    return (
        <section id={id} aria-label={title} className="scroll-mt-8">
            <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-warning sm:text-xl">
                    <Flame className="size-5" />
                    {title}
                </h2>
                <Link
                    href={moreHref}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-medium text-primary"
                >
                    Xem thêm
                    <ArrowRight className="size-3.5" />
                </Link>
            </div>
            <div className="mb-5 flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:gap-8">
                <div className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-card px-3 md:w-64 md:shrink-0">
                    <ListFilter className="size-4 text-muted-foreground" />
                    <span className="shrink-0 text-xs text-muted-foreground">
                        Lọc theo:
                    </span>
                    <Select
                        aria-label={`Địa điểm ${title}`}
                        placeholder="Địa điểm"
                        value={city}
                        onValueChange={(value) => setCity(value ?? "")}
                        options={JOB_LOCATIONS}
                        className="h-10 border-0! px-1 text-xs shadow-none!"
                    />
                </div>
                <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Địa điểm trước – ${title}`}
                        className="shrink-0 rounded-full"
                        onClick={() =>
                            tabsRef.current?.scrollBy({
                                left: -200,
                                behavior: "smooth",
                            })
                        }
                    >
                        <ChevronLeft />
                    </Button>
                    <div
                        ref={tabsRef}
                        className="flex min-w-0 flex-1 gap-2 overflow-x-auto py-1 [scrollbar-width:none]"
                        aria-label={`Lọc nhanh ${title}`}
                    >
                        {[
                            "",
                            "TP.HCM",
                            "An Giang",
                            "Bà Rịa - Vũng Tàu",
                            "Bạc Liêu",
                            "Bến Tre",
                            "Hà Nội",
                            "Đà Nẵng",
                        ].map((value) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={city === value}
                                onClick={() => setCity(value)}
                                className={`min-h-10 shrink-0 rounded-full border px-4 text-xs font-medium transition ${city === value ? "border-brand-deep bg-brand-deep text-white" : "border-border/60 bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"}`}
                            >
                                {value || "Tất cả"}
                            </button>
                        ))}
                    </div>
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label={`Địa điểm tiếp – ${title}`}
                        className="shrink-0 rounded-full border-primary text-primary"
                        onClick={() =>
                            tabsRef.current?.scrollBy({
                                left: 200,
                                behavior: "smooth",
                            })
                        }
                    >
                        <ChevronRight />
                    </Button>
                </div>
            </div>
            {isPending || isPlaceholderData ? (
                <LoadingState title={homeJobMessages.loading} />
            ) : isError ? (
                <FeedbackState
                    kind="error"
                    title={homeJobMessages.error}
                    action={
                        <Button variant="outline" onClick={() => void refetch()}>
                            {homeJobMessages.retry}
                        </Button>
                    }
                />
            ) : jobs.length ? (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {jobs.map((job) => (
                        <JobCard key={job.id} job={job} hot={hotOnly || job.isHot === true} />
                    ))}
                </div>
            ) : (
                <EmptyState
                    title={city ? homeJobMessages.emptyCity : emptyTitle}
                    description={city ? homeJobMessages.chooseCity : homeJobMessages.comeBack}
                    action={city ? (
                        <Button variant="outline" onClick={() => setCity("")}>
                            {homeJobMessages.clearCity}
                        </Button>
                    ) : undefined}
                />
            )}
        </section>
    );
}

export function HomeJobCollections({
    initialJobs,
    initialHotJobs,
}: {
    initialJobs?: JobSearchResponse;
    initialHotJobs?: JobSearchResponse;
}) {
    return (
        <div className="space-y-12 sm:space-y-16">
            <div className="ui-container">
                <Collection
                    id="featured-jobs"
                    title={homeJobMessages.latest}
                    initialJobs={initialJobs}
                />
            </div>
            <div className="home-hot-jobs py-6 sm:py-8">
                <div className="ui-container">
                    <Collection
                        id="hot-jobs"
                        title={homeJobMessages.hot}
                        hotOnly
                        initialJobs={initialHotJobs}
                    />
                </div>
            </div>
        </div>
    );
}
