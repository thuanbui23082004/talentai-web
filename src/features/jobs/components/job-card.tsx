"use client";

import Image from "next/image";
import Link from "next/link";
import { Flame } from "lucide-react";
import { useState, type ReactNode } from "react";
import { formatDeadline, formatSalaryRange } from "@/lib/utils";
import type { Job } from "../types";
import { WORK_TYPE_LABELS, WORK_MODE_LABELS, experienceLabel } from "../constants/labels";
import { homeJobMessages } from "../constants/messages";
import { JobHoverPreview } from "./job-hover-preview";
import { SaveJobButton } from "./save-job-button";
import "./job-card.css";

export function JobCard({
    job,
    variant = "default",
    hot = job.isHot === true,
    footer,
    onUnsave,
    onSelect,
    className = "",
}: {
    job: Job;
    variant?: "default" | "application" | "saved" | "recruiter";
    hot?: boolean;
    footer?: ReactNode;
    onUnsave?: () => void;
    onSelect?: () => void;
    className?: string;
}) {
    const highlightHot = variant === "default" && hot;
    const logo = job.company.logoUrl;
    const [failedLogo, setFailedLogo] = useState<string>();
    const wordmark =
        variant === "recruiter" || highlightHot || !!logo
            ? job.company.name
                  .replace(/^Công ty(?: mẫu)?\s*/i, "")
                  .split(/\s+/)
                  .slice(-2)
                  .map((word) => word[0])
                  .join("")
                  .toLocaleUpperCase("vi")
            : job.company.name.replace("Công ty mẫu ", "");
    const card = (
        <article
            role={onSelect ? "button" : undefined}
            {...(onSelect ? { tabIndex: 0 } : {})}
            onClick={onSelect}
            onKeyDown={onSelect ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(); } } : undefined}
            data-job-card-variant={variant}
            data-job-hot={highlightHot || undefined}
            className={`group relative flex min-w-0 flex-col gap-3 rounded-xl border border-border/60 bg-card p-3.5 shadow-card transition hover:border-primary/30 hover:shadow-float ${variant !== "default" ? "h-full" : ""} ${onSelect ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" : ""} ${className}`}
        >
            {highlightHot && (
                <span className="job-card-hot-badge" title={homeJobMessages.hot}>
                    <Flame size={16} fill="currentColor" aria-hidden="true">
                        <path className="job-card-hot-flame-core" d="M12 12.5c.4 1.7 2.5 3 2.5 5a2.5 2.5 0 0 1-5 0c0-1.5 1-3.2 2.5-5Z" />
                    </Flame>
                    {homeJobMessages.hotBadge}
                </span>
            )}
            <div className="flex min-w-0 items-start gap-3">
                <span
                    aria-hidden="true"
                    data-slot="job-card-logo"
                    className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-secondary/15 overflow-hidden text-center text-[13px] font-extrabold tracking-tight break-words text-primary sm:size-18"
                >
                    {logo && logo !== failedLogo ? (
                        <Image src={logo} alt="" width={72} height={72} unoptimized
                            onError={() => setFailedLogo(logo)} className="size-full object-contain" />
                    ) : wordmark}
                </span>
                <div className="min-w-0 flex-1">
                    <h3 className="min-w-0 text-[15px] font-semibold leading-5">
                        {onSelect || (variant === "saved" && job.status !== "open") ? (
                            <span className="block truncate" title={job.title}>
                                {job.title}
                            </span>
                        ) : (
                            <Link
                                prefetch={false}
                                href={
                                    variant === "recruiter"
                                        ? `/recruiter/jobs/${job.id}`
                                        : `/jobs/${job.id}`
                                }
                                className="block w-full truncate text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                title={job.title}
                            >
                                {job.title}
                            </Link>
                        )}
                    </h3>
                    <p
                        data-slot="job-card-company"
                        className="mt-0.5 truncate text-[13px] leading-5 text-muted-foreground"
                        title={job.company.name}
                    >
                        {job.company.name}
                    </p>
                    <div
                        data-slot="job-card-salary-location"
                        className="mt-1.5 flex items-center gap-x-2 text-[13px] leading-5 font-medium text-primary"
                    >
                        <span
                            className="shrink-0"
                            title={formatSalaryRange(job.salary)}
                        >
                            {formatSalaryRange(job.salary, true)}
                        </span>
                        <span
                            aria-hidden="true"
                            className="h-3 shrink-0 border-l border-border"
                        />
                        <span
                            className="min-w-0 truncate"
                            title={[job.location.ward, job.location.city]
                                .filter(Boolean)
                                .join(", ")}
                        >
                            {job.location.city}
                            {job.location.ward ? ` · ${job.location.ward}` : ""}
                        </span>
                    </div>
                </div>
            </div>
            <div
                className={`flex items-end justify-between gap-3 ${variant === "default" ? "mt-auto" : ""}`}
            >
                <div
                    data-slot="job-card-tags"
                    className="flex min-w-0 flex-wrap gap-1.5 text-xs leading-4 text-muted-foreground"
                >
                    <span className="rounded-lg bg-muted px-2 py-1">
                        {WORK_TYPE_LABELS[job.workType]}
                    </span>
                    <span className="rounded-lg bg-muted px-2 py-1">
                        {experienceLabel(job)}
                    </span>
                    {job.workMode && (
                        <span className="rounded-lg bg-muted px-2 py-1">
                            {WORK_MODE_LABELS[job.workMode]}
                        </span>
                    )}
                    <span className="rounded-lg bg-muted px-2 py-1">
                        {formatDeadline(job.applicationDeadline)}
                    </span>
                </div>
                {variant !== "recruiter" && !onSelect && (
                    <SaveJobButton job={job} onUnsave={onUnsave} />
                )}
            </div>
            {footer}
        </article>
    );
    return variant !== "default" ? (
        card
    ) : (
        <JobHoverPreview job={job} inModal={!!onSelect}>{card}</JobHoverPreview>
    );
}
