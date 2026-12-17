"use client";

import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FeedbackState } from "@/components/shared/feedback-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui";
import { homeJobMessages as messages } from "../constants/messages";
import { useJobs } from "../hooks/use-jobs";
import { JobCard } from "./job-card";

export function HotJobsSidebar() {
    const { data, isPending, isError, refetch } = useJobs({ hotOnly: true, pageSize: 6 });

    return (
        <aside aria-labelledby="profile-hot-jobs" className="min-w-0 space-y-3 xl:sticky xl:top-24 xl:self-start">
            <div className="flex items-center justify-between gap-3 px-1">
                <h2 id="profile-hot-jobs" className="flex items-center gap-2 font-semibold text-warning">
                    <Flame className="size-5" aria-hidden="true" />
                    {messages.hot}
                </h2>
                <Link href="/jobs?hotOnly=true" prefetch={false} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline">
                    Xem thêm <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
            </div>
            {isPending ? (
                <LoadingState title={messages.loading} />
            ) : isError ? (
                <FeedbackState kind="error" title={messages.error} action={
                    <Button variant="outline" onClick={() => void refetch()}>{messages.retry}</Button>
                } />
            ) : data.items.length ? (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
                    {data.items.map(job => (
                        <JobCard key={job.id} job={job} hot className="[&_[data-slot=job-card-logo]]:size-12 [&_h3_a]:line-clamp-2 [&_h3_a]:whitespace-normal [&_h3_a]:wrap-anywhere" />
                    ))}
                </div>
            ) : (
                <EmptyState title={messages.emptyHot} description={messages.comeBack} />
            )}
        </aside>
    );
}
