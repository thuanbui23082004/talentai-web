"use client";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
    BriefcaseBusiness,
    ChevronLeft,
    ChevronRight,
    Clock3,
    LayoutGrid,
    List,
    MapPin,
    Plus,
    Wallet,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRecruiterJobs } from '../../hooks/use-create-job';
import { useRecruiterJobCounts } from '../../hooks/use-recruiter-job-counts';
import { toRecruiterJobView } from '../../utils/job-view';
import { JobDataState } from './job-data-state';
import {
    postingStatusLabels,
    type PostingStatus,
} from "@/lib/jobs/recruiter-filters";
import "./recruiter-job-filters.css";
import "./jobs-management-header.css";
import { JobStatIllustration, type JobStatKind } from './job-stat-illustration';

export function RecruiterJobs({
    status,
    page = 1,
}: {
    status?: PostingStatus;
    page?: number;
}) {
    const t = useTranslations("Recruiter");
    const router = useRouter();
    const query = useRecruiterJobs({ status, page, pageSize: 8 });
    const counts = useRecruiterJobCounts();
    const [grid, setGrid] = useState(true);
    const [search, setSearch] = useState("");
    const pageJobs = query.data?.items.map(toRecruiterJobView) ?? [];
    const normalize = (value: string) =>
        value
            .toLocaleLowerCase("vi")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d");
    const jobs = pageJobs.filter((job) =>
        normalize(job.title).includes(normalize(search.trim())),
    );
    const meta = query.data?.meta;
    const tabs = ["ACTIVE", "DRAFT", "PAUSED", "CLOSED", "EXPIRED"] as const;
    const stats = [
        {
            label: t("totalJobPosts"),
            value: counts.count(),
            tone: "total",
        },
        {
            label: postingStatusLabels.ACTIVE,
            value: counts.count("ACTIVE"),
            tone: "active",
        },
        {
            label: postingStatusLabels.PAUSED,
            value: counts.count("PAUSED"),
            tone: "paused",
        },
        {
            label: postingStatusLabels.CLOSED,
            value: counts.count("CLOSED"),
            tone: "closed",
        },
    ] satisfies { label: string; value: number | undefined; tone: JobStatKind }[];

    function navigate(nextStatus: PostingStatus | undefined, nextPage = 1) {
        setSearch("");
        const params = new URLSearchParams();
        if (nextStatus) params.set("status", nextStatus);
        if (nextPage > 1) params.set("page", String(nextPage));
        router.push(`/recruiter/jobs${params.size ? `?${params}` : ""}`, {
            scroll: false,
        });
    }

    return (
        <div className="jobs-page jobs-management-page">
            <header className="jobs-page-heading jobs-management-heading">
                <div className="jobs-management-title">
                    <PageTitle>{t("jobTitle")}</PageTitle>
                    <PageDescription>{t("jobSubtitle")}</PageDescription>
                </div>
                <Button
                    nativeButton={false}
                    render={<Link href="/recruiter/jobs/new" />}
                >
                    <Plus size={18} aria-hidden="true" />
                    {t("post")}
                </Button>
            </header>
            <section
                className="jobs-management-stats"
                aria-label="Thống kê tin đăng"
                aria-busy={counts.isPending}
            >
                <ul>
                    {stats.map(({ label, value, tone }) => (
                        <li key={tone}>
                            <span
                                className={`jobs-stat-icon jobs-stat-${tone}`}
                            >
                                <JobStatIllustration kind={tone} />
                            </span>
                            <div>
                                <p>{label}</p>
                                <strong>{value ?? "—"}</strong>
                            </div>
                        </li>
                    ))}
                </ul>
                {counts.isError && (
                    <p className="jobs-counts-error" role="alert">
                        {t("jobCountsError")}
                        <Button
                            variant="link"
                            size="sm"
                            onClick={() => void counts.refetch()}
                        >
                            Thử lại
                        </Button>
                    </p>
                )}
            </section>
            <section
                className="jobs-management-workspace"
                aria-label={t("jobTitle")}
            >
                <section
                    className="recruiter-panel recruiter-job-filters"
                    aria-labelledby="job-status-filter-title"
                >
                    <h2 id="job-status-filter-title" className="sr-only">
                        {t("filterStatus")}
                    </h2>
                    <div
                        className="recruiter-job-filter-options"
                        role="group"
                        aria-label={t("filterStatus")}
                    >
                        <Button
                            variant={!status ? "default" : "outline"}
                            aria-label={t("allStatuses")}
                            aria-pressed={!status}
                            onClick={() => navigate(undefined)}
                        >
                            {t("allStatuses")}
                            <span>({counts.count() ?? "—"})</span>
                        </Button>
                        {tabs.map((value) => (
                            <Button
                                key={value}
                                variant={
                                    status === value ? "default" : "outline"
                                }
                                aria-label={postingStatusLabels[value]}
                                aria-pressed={status === value}
                                onClick={() => navigate(value)}
                            >
                                {postingStatusLabels[value]}
                                <span>({counts.count(value) ?? "—"})</span>
                            </Button>
                        ))}
                    </div>
                    <div className="jobs-management-search">
                        <Input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={t("jobSearchPlaceholder")}
                            aria-label={t("jobSearch")}
                        />
                    </div>
                    {query.isSuccess && (
                        <div className="recruiter-job-filter-summary">
                            <div>
                                <Button
                                    size="icon"
                                    variant={grid ? "default" : "outline"}
                                    aria-label={t("grid")}
                                    aria-pressed={grid}
                                    onClick={() => setGrid(true)}
                                >
                                    <LayoutGrid size={16} />
                                </Button>
                                <Button
                                    size="icon"
                                    variant={!grid ? "default" : "outline"}
                                    aria-label={t("list")}
                                    aria-pressed={!grid}
                                    onClick={() => setGrid(false)}
                                >
                                    <List size={16} />
                                </Button>
                            </div>
                        </div>
                    )}
                </section>
                {query.isSuccess && (
                    <p className="jobs-management-results" role="status">
                        {search.trim()
                            ? t("jobSearchResults", {
                                  count: jobs.length,
                                  total: pageJobs.length,
                              })
                            : t("results", { count: meta?.totalItems ?? 0 })}
                    </p>
                )}
                {query.isPending || query.isError ? (
                    <JobDataState
                        loading={query.isPending}
                        error={query.error}
                        onRetry={() => void query.refetch()}
                    />
                ) : (
                    <>
                        {jobs.length ? (
                            <div
                                className={`job-card-grid ${grid ? "" : "list-view"}`}
                            >
                                {jobs.map((job) => (
                                    <Link
                                        className="recruiter-panel job-card recruiter-job-card-link"
                                        key={job.id}
                                        href={`/recruiter/jobs/${job.id}`}
                                        aria-label={`${t("detail")}: ${job.title}`}
                                    >
                                        <div
                                            className={`company-monogram overflow-hidden monogram-${job.initials.toLowerCase()}`}
                                            aria-hidden="true"
                                        >
                                            {job.companyLogoUrl ? (
                                                <Image
                                                    src={job.companyLogoUrl}
                                                    alt=""
                                                    width={82}
                                                    height={82}
                                                    unoptimized
                                                    className="size-full object-contain"
                                                />
                                            ) : (
                                                <>
                                                    {job.initials}
                                                    <span>GROUP</span>
                                                </>
                                            )}
                                        </div>
                                        <div className="job-card-content">
                                            <div className="job-card-title">
                                                <h2 title={job.title}>
                                                    {job.title}
                                                </h2>
                                                <span
                                                    className={`job-status ${job.status === "draft" ? "draft-status" : ""}`}
                                                >
                                                    <span className="status-dot" />
                                                    {job.postingStatus
                                                        ? postingStatusLabels[
                                                              job.postingStatus
                                                          ]
                                                        : t(job.status)}
                                                </span>
                                            </div>
                                            <p className="company-name">
                                                {job.company}
                                            </p>
                                            <div className="job-card-meta">
                                                <span className="job-salary">
                                                    <Wallet size={12} />
                                                    {job.salary === "negotiable"
                                                        ? t("negotiable")
                                                        : job.salary}
                                                </span>
                                                <span>
                                                    <MapPin size={12} />
                                                    {job.location}
                                                </span>
                                                <span>
                                                    <Clock3 size={12} />
                                                    {t(job.type)}
                                                </span>
                                            </div>
                                            <div className="job-card-footer">
                                                <small>
                                                    {t("updated", {
                                                        hours: job.hours,
                                                    })}
                                                </small>
                                                <span
                                                    className={buttonVariants({
                                                        variant: "outline",
                                                        size: "sm",
                                                    })}
                                                >
                                                    {t("detail")}
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <section className="recruiter-panel empty-state">
                                <BriefcaseBusiness size={32} />
                                <h2>{t("empty")}</h2>
                                <p>
                                    {t(
                                        search.trim()
                                            ? "jobSearchEmpty"
                                            : "statusEmptyHint",
                                    )}
                                </p>
                                {(status || search.trim()) && (
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            search.trim()
                                                ? setSearch("")
                                                : navigate(undefined)
                                        }
                                    >
                                        {t(
                                            search.trim()
                                                ? "clear"
                                                : "allStatuses",
                                        )}
                                    </Button>
                                )}
                            </section>
                        )}
                        {meta && meta.totalPages > 1 && (
                            <nav
                                className="jobs-pagination"
                                aria-label={t("jobs")}
                            >
                                <Button
                                    variant="outline"
                                    size="icon"
                                    disabled={page <= 1}
                                    aria-label={t("previous")}
                                    onClick={() => navigate(status, page - 1)}
                                >
                                    <ChevronLeft size={16} />
                                </Button>
                                <span>
                                    {t("pageOf", {
                                        page,
                                        total: meta.totalPages,
                                    })}
                                </span>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    disabled={page >= meta.totalPages}
                                    aria-label={t("next")}
                                    onClick={() => navigate(status, page + 1)}
                                >
                                    <ChevronRight size={16} />
                                </Button>
                            </nav>
                        )}
                    </>
                )}
            </section>
        </div>
    );
}
