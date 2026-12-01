"use client";
import { PageTitle, PageDescription } from "@/components/shared/page-heading";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
    FileText,
    MoreHorizontal,
    PenLine,
    Search,
    SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRecruiterJobs, JobCard } from "@/features/jobs";
import {
    useRecruiterApplications,
    useApplicantCv,
} from "@/features/applications";
import { CandidateCvViewer } from "@/features/applications";
import { InterviewChoice } from "@/features/interviews";
import { vietnamDay, shiftMonth } from "@/features/interviews";
import {
    getOverview,
    getFunnel,
    getTimeseries,
} from "@/features/recruiter-stats/services";
import { statsErrorKey } from "@/features/recruiter-stats/errors";
import { metrics, type StatsQuery } from "@/features/recruiter-stats/schemas";
import { DashboardChart } from "@/features/recruiter-stats/components/dashboard-chart";
import { DashboardCalendar } from "@/features/recruiter-stats/components/dashboard-calendar";
import "./statistics-dashboard.css";

function DataState({
    pending,
    error,
    retry,
    children,
}: {
    pending: boolean;
    error: unknown;
    retry: () => void;
    children: ReactNode;
}) {
    const t = useTranslations("RecruiterStats");
    if (pending)
        return (
            <div
                className="stats-skeleton"
                aria-label={t("loading")}
                aria-busy="true"
            />
        );
    if (error)
        return (
            <div className="stats-error" role="alert">
                <p>{t(`errors.${statsErrorKey(error)}`)}</p>
                <Button size="sm" variant="outline" onClick={retry}>
                    {t("retry")}
                </Button>
            </div>
        );
    return children;
}
type CandidateTab = "all" | "reviewing" | "potential" | "interview" | "hired";
export function StatisticsDashboard() {
    const t = useTranslations("RecruiterStats");
    const statuses = useTranslations("Candidates.statuses");
    const jobText = useTranslations("JobForm");
    const recruiter = useTranslations("Recruiter");
    const candidates = useTranslations("Candidates");
    const jobs = useRecruiterJobs();
    const cv = useApplicantCv();
    const [filters, setFilters] = useState<StatsQuery>({});
    const [showFilters, setShowFilters] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [tab, setTab] = useState<CandidateTab>("all");
    const [activeCv, setActiveCv] = useState<string | null>(null);
    const [jobSort, setJobSort] = useState("popular");
    const [metric, setMetric] =
        useState<(typeof metrics)[number]>("applications");
    const [interval, setInterval] = useState<"day" | "week" | "month">("month");
    const [today] = useState(() => vietnamDay(new Date().toISOString()));
    const valid = !filters.from || !filters.to || filters.from <= filters.to;
    const overview = useQuery({
        queryKey: ["recruiter-stats", "overview", filters],
        queryFn: ({ signal }) => getOverview(filters, signal),
        retry: false,
        enabled: valid,
    });
    const funnel = useQuery({
        queryKey: ["recruiter-stats", "funnel", filters],
        queryFn: ({ signal }) => getFunnel(filters, signal),
        retry: false,
        enabled: valid,
    });
    const chartEnd =
        filters.to ??
        (filters.from && filters.from > today ? filters.from : today);
    const chartQuery = {
        ...filters,
        from: filters.from ?? `${shiftMonth(chartEnd.slice(0, 7), -6)}-01`,
        to: chartEnd,
        metric,
        interval,
    };
    const series = useQuery({
        queryKey: ["recruiter-stats", "series", chartQuery],
        queryFn: ({ signal }) => getTimeseries(chartQuery, signal),
        retry: false,
        enabled: valid && chartQuery.from <= chartQuery.to,
    });
    const recent = useRecruiterApplications({
        jobId: filters.jobId,
        status: tab !== "all" && tab !== "potential" ? [tab] : undefined,
        classification: tab === "potential" ? "potential" : undefined,
        sort: "applied_desc",
        page: 1,
        pageSize: 2,
    });
    const data = overview.data;
    const stages = funnel.data?.stages ?? [];
    const points = series.data?.points ?? [];
    const number = (value?: number) =>
        value === undefined
            ? t("noRate")
            : new Intl.NumberFormat("vi").format(value);
    const percent = (value?: number) =>
        value === undefined
            ? t("noRate")
            : new Intl.NumberFormat("vi", {
                  style: "percent",
                  maximumFractionDigits: 1,
              }).format(value);
    const activeJobs = (jobs.data?.items ?? [])
        .filter(
            (job) =>
                job.status === "open" &&
                (!filters.jobId || job.id === filters.jobId),
        )
        .sort((a, b) =>
            jobSort === "popular"
                ? (b.stats?.applicationCount ?? 0) -
                  (a.stats?.applicationCount ?? 0)
                : (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
        );
    const statCards = [
        { key: "applications", value: data?.totalApplications },
        {
            key: "reviewing",
            value: data?.applicationsByStatus
                ? (data.applicationsByStatus.reviewing ?? 0)
                : undefined,
        },
        {
            key: "hired",
            value: data?.applicationsByStatus
                ? (data.applicationsByStatus.hired ?? 0)
                : undefined,
        },
        {
            key: "rejected",
            value: data?.applicationsByStatus
                ? (data.applicationsByStatus.rejected ?? 0)
                : undefined,
        },
    ] as const;
    return (
        <div className="stats-dashboard dashboard-figma">
            <header className="dashboard-page-heading"><div><PageTitle>{t("heading")}</PageTitle><PageDescription>{t("description")}</PageDescription></div></header>
            <div className="dashboard-figma-grid">
                <div className="dashboard-main-column">
                    <section aria-label={t("overview")}>
                        <DataState
                            pending={valid && overview.isPending}
                            error={overview.error}
                            retry={() => void overview.refetch()}
                        >
                            <div className="stats-cards">
                                {statCards.map((stat, index) => (
                                    <article
                                        className={`stat-card ${index === 0 ? "featured" : ""}`}
                                        key={stat.key}
                                    >
                                        <div className="dashboard-stat-label">
                                            <span>{t(stat.key)}</span>
                                            <MoreHorizontal
                                                size={16}
                                                aria-hidden="true"
                                            />
                                        </div>
                                        <strong>{number(stat.value)}</strong>
                                    </article>
                                ))}
                            </div>
                        </DataState>
                    </section>
                    <section className="recruiter-panel dashboard-chart-panel">
                        <div className="dashboard-section-title">
                            <h2>
                                {metric === "applications"
                                    ? t("applicationChart")
                                    : t(`metrics.${metric}`)}
                            </h2>
                            {series.data && (
                                <span className="dashboard-count-chip">
                                    {t("chartCount", {
                                        count: points.reduce(
                                            (sum, point) => sum + point.value,
                                            0,
                                        ),
                                    })}
                                </span>
                            )}
                            <Button
                                size="sm"
                                variant="ghost"
                                className="dashboard-chart-period"
                                aria-expanded={showFilters}
                                aria-label={t("filters")}
                                onClick={() =>
                                    setShowFilters((value) => !value)
                                }
                            >
                                {filters.from || filters.to
                                    ? t("customPeriod")
                                    : t("sevenMonths")}
                                <SlidersHorizontal size={12} />
                            </Button>
                        </div>
                        <div className="stats-filters" hidden={!showFilters}>
                            <label>
                                {t("from")}
                                <Input
                                    type="date"
                                    value={filters.from ?? ""}
                                    onChange={(e) =>
                                        setFilters((current) => ({
                                            ...current,
                                            from: e.target.value || undefined,
                                        }))
                                    }
                                />
                            </label>
                            <label>
                                {t("to")}
                                <Input
                                    type="date"
                                    value={filters.to ?? ""}
                                    onChange={(e) =>
                                        setFilters((current) => ({
                                            ...current,
                                            to: e.target.value || undefined,
                                        }))
                                    }
                                />
                            </label>
                            <InterviewChoice
                                label={t("job")}
                                value={filters.jobId ?? ""}
                                change={(value) =>
                                    setFilters((current) => ({
                                        ...current,
                                        jobId: value || undefined,
                                    }))
                                }
                                items={[
                                    { value: "", label: t("allJobs") },
                                    ...(jobs.data?.items ?? []).map((job) => ({
                                        value: job.id,
                                        label: job.title,
                                    })),
                                ]}
                            />
                            <Button
                                variant="ghost"
                                onClick={() => setFilters({})}
                            >
                                {t("clear")}
                            </Button>
                            <Button
                                variant="outline"
                                disabled={
                                    !valid ||
                                    overview.isFetching ||
                                    series.isFetching
                                }
                                onClick={() => {
                                    void overview.refetch();
                                    void funnel.refetch();
                                    void series.refetch();
                                }}
                            >
                                {t("refresh")}
                            </Button>
                        </div>
                        {!valid ? (
                            <p role="alert" className="stats-error">
                                {t("dateOrder")}
                            </p>
                        ) : (
                            <DataState
                                pending={series.isPending}
                                error={series.error}
                                retry={() => void series.refetch()}
                            >
                                <DashboardChart
                                    points={points}
                                    label={t(`metrics.${metric}`)}
                                />
                                {!points.some((point) => point.value > 0) && (
                                    <p className="stats-empty">{t("empty")}</p>
                                )}
                            </DataState>
                        )}
                    </section>
                    <section className="dashboard-open-jobs">
                        <div className="dashboard-section-title">
                            <h2>
                                {t("activeJobs")}
                                <span> ({number(activeJobs.length)})</span>
                            </h2>
                            <InterviewChoice
                                label={t("jobSort")}
                                value={jobSort}
                                change={setJobSort}
                                items={[
                                    { value: "popular", label: t("popular") },
                                    { value: "newest", label: t("newest") },
                                ]}
                            />
                            <Link href="/recruiter/jobs">{t("viewAll")}</Link>
                        </div>
                        <DataState
                            pending={jobs.isPending}
                            error={jobs.error}
                            retry={() => void jobs.refetch()}
                        >
                            {activeJobs.length ? (
                                <div className="dashboard-job-cards">
                                    {activeJobs.slice(0, 3).map((job) => (
                                        <JobCard
                                            key={job.id}
                                            job={job}
                                            variant="recruiter"
                                            className="dashboard-job-card"
                                            footer={
                                                <div className="dashboard-shared-job-footer">
                                                    <span>
                                                        {recruiter(
                                                            "applicants",
                                                            {
                                                                count:
                                                                    job.stats
                                                                        ?.applicationCount ??
                                                                    0,
                                                            },
                                                        )}
                                                    </span>
                                                    <Link
                                                        href={`/recruiter/jobs/${job.id}`}
                                                    >
                                                        {t("manageJob")}
                                                    </Link>
                                                </div>
                                            }
                                        />
                                    ))}
                                </div>
                            ) : (
                                <p className="stats-empty">{t("empty")}</p>
                            )}
                        </DataState>
                    </section>
                </div>
                <aside className="dashboard-side-column">
                    <DashboardCalendar jobId={filters.jobId} />
                    <section className="recruiter-panel dashboard-hiring">
                        <h2>{t("startHiring")}</h2>
                        <Link
                            className="dashboard-compose"
                            href="/recruiter/jobs/new"
                        >
                            <PenLine size={16} />
                            {t("compose")}
                        </Link>
                        <div className="dashboard-hiring-divider" />
                        <Link
                            className="dashboard-find-candidates"
                            href="/recruiter/candidates"
                        >
                            <Search size={16} />
                            {t("findCandidates")}
                        </Link>
                        <p>{t("hiringDescription")}</p>
                    </section>
                </aside>
            </div>
            <section
                className="recruiter-panel dashboard-candidate-panel"
                style={{ marginTop: "20px" }}
            >
                <div className="dashboard-section-title">
                    <h2>
                        {t("candidateList")}
                        <span> ({number(recent.data?.meta.totalItems)})</span>
                    </h2>
                    <Link href="/recruiter/candidates">{t("viewAll")}</Link>
                </div>
                <div className="dashboard-candidate-tabs">
                    {(
                        [
                            "all",
                            "reviewing",
                            "potential",
                            "interview",
                            "hired",
                        ] as const
                    ).map((value) => (
                        <Button
                            key={value}
                            size="sm"
                            variant="ghost"
                            aria-pressed={tab === value}
                            className={tab === value ? "is-active" : ""}
                            onClick={() => setTab(value)}
                        >
                            {t(`candidateTabs.${value}`)}
                        </Button>
                    ))}
                </div>
                <DataState
                    pending={recent.isPending}
                    error={recent.error}
                    retry={() => void recent.refetch()}
                >
                    {recent.data?.items.length ? (
                        <div className="stats-table-scroll">
                            <table className="dashboard-candidate-table">
                                <thead>
                                    <tr>
                                        <th>{candidates("candidate")}</th>
                                        <th>{t("position")}</th>
                                        <th>{candidates("appliedAt")}</th>
                                        <th>{jobText("workType")}</th>
                                        <th>{candidates("attachedCv")}</th>
                                        <th>{candidates("status")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recent.data.items.map((app) => {
                                        const job = jobs.data?.items.find(
                                            (job) => job.id === app.jobId,
                                        );
                                        return (
                                            <tr key={app.id}>
                                                <td>
                                                    <Link
                                                        href={`/recruiter/candidates/${app.id}`}
                                                    >
                                                        <strong>
                                                            {
                                                                app.candidate
                                                                    .fullName
                                                            }
                                                        </strong>
                                                    </Link>
                                                </td>
                                                <td>{app.jobTitle}</td>
                                                <td>
                                                    {new Intl.DateTimeFormat(
                                                        "vi",
                                                        {
                                                            timeZone:
                                                                "Asia/Ho_Chi_Minh",
                                                        },
                                                    ).format(
                                                        new Date(app.appliedAt),
                                                    )}
                                                </td>
                                                <td>
                                                    {job
                                                        ? jobText(
                                                              `workTypes.${job.workType}`,
                                                          )
                                                        : t("noRate")}
                                                </td>
                                                <td>
                                                    <Button
                                                        className="dashboard-cv-button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={
                                                            !app.cvId ||
                                                            cv.isPending
                                                        }
                                                        onClick={() => {
                                                            cv.reset();
                                                            setActiveCv(app.id);
                                                            cv.mutate(app.id);
                                                        }}
                                                    >
                                                        <FileText size={11} />
                                                        {candidates("viewCv")}
                                                    </Button>
                                                </td>
                                                <td>
                                                    <span className="dashboard-status-dot" />
                                                    {statuses(app.status)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="stats-empty">{t("empty")}</p>
                    )}
                </DataState>
            </section>
            <details
                className="recruiter-panel dashboard-advanced"
                open={expanded}
                onToggle={(event) => setExpanded(event.currentTarget.open)}
            >
                <summary>{t("advanced")}</summary>
                {expanded && (
                    <>
                        <div className="dashboard-extended-stats">
                            <span>
                                {t("jobs")}
                                <strong>
                                    {data?.jobsByStatus
                                        ? number(
                                              Object.values(
                                                  data.jobsByStatus,
                                              ).reduce(
                                                  (sum, count) => sum + count,
                                                  0,
                                              ),
                                          )
                                        : t("noRate")}
                                </strong>
                            </span>
                            <span>
                                {t("hireRate")}
                                <strong>{percent(data?.hireRate)}</strong>
                            </span>
                            <span>
                                {t("upcoming")}
                                <strong>
                                    {number(data?.upcomingInterviews)}
                                </strong>
                            </span>
                            <span>
                                {t("completed")}
                                <strong>
                                    {number(data?.completedInterviews)}
                                </strong>
                            </span>
                        </div>
                        <div className="stats-chart-filters">
                            <InterviewChoice
                                label={t("metric")}
                                value={metric}
                                change={(value) =>
                                    setMetric(value as typeof metric)
                                }
                                items={metrics.map((value) => ({
                                    value,
                                    label: t(`metrics.${value}`),
                                }))}
                            />
                            <InterviewChoice
                                label={t("interval")}
                                value={interval}
                                change={(value) =>
                                    setInterval(value as typeof interval)
                                }
                                items={(["day", "week", "month"] as const).map(
                                    (value) => ({
                                        value,
                                        label: t(`intervals.${value}`),
                                    }),
                                )}
                            />
                        </div>
                        <div className="dashboard-detail-grid">
                            <section>
                                <h2>{t("funnel")}</h2>
                                {valid && (
                                    <DataState
                                        pending={funnel.isPending}
                                        error={funnel.error}
                                        retry={() => void funnel.refetch()}
                                    >
                                        {stages.some(
                                            (stage) => stage.count > 0,
                                        ) ? (
                                            <div className="stats-table-scroll">
                                                <table className="stats-funnel">
                                                    <thead>
                                                        <tr>
                                                            <th>
                                                                {t("stage")}
                                                            </th>
                                                            <th>
                                                                {t("count")}
                                                            </th>
                                                            <th>
                                                                {t(
                                                                    "conversion",
                                                                )}
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {stages.map(
                                                            (stage, index) => (
                                                                <tr
                                                                    key={`${stage.name}-${index}`}
                                                                >
                                                                    <td>
                                                                        <strong>
                                                                            {[
                                                                                "submitted",
                                                                                "reviewing",
                                                                                "interview",
                                                                                "hired",
                                                                            ].includes(
                                                                                stage.name,
                                                                            )
                                                                                ? t(
                                                                                      `stages.${stage.name}`,
                                                                                  )
                                                                                : stage.name}
                                                                        </strong>
                                                                        <progress
                                                                            max={Math.max(
                                                                                1,
                                                                                ...stages.map(
                                                                                    (
                                                                                        item,
                                                                                    ) =>
                                                                                        item.count,
                                                                                ),
                                                                            )}
                                                                            value={
                                                                                stage.count
                                                                            }
                                                                        />
                                                                    </td>
                                                                    <td>
                                                                        {number(
                                                                            stage.count,
                                                                        )}
                                                                    </td>
                                                                    <td>
                                                                        {index ===
                                                                        0
                                                                            ? t(
                                                                                  "noRate",
                                                                              )
                                                                            : percent(
                                                                                  stage.conversionRate,
                                                                              )}
                                                                    </td>
                                                                </tr>
                                                            ),
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : (
                                            <p className="stats-empty">
                                                {t("empty")}
                                            </p>
                                        )}
                                    </DataState>
                                )}
                            </section>
                            <section>
                                <h2>{t("topJobs")}</h2>
                                <DataState
                                    pending={valid && overview.isPending}
                                    error={overview.error}
                                    retry={() => void overview.refetch()}
                                >
                                    {data?.topJobs?.length ? (
                                        <div className="stats-table-scroll">
                                            <table className="dashboard-top-jobs-table">
                                                <thead>
                                                    <tr>
                                                        <th>{t("position")}</th>
                                                        <th>
                                                            {t("applications")}
                                                        </th>
                                                        <th>{t("hired")}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {data.topJobs.map(
                                                        (job, index) => (
                                                            <tr
                                                                key={
                                                                    job.jobId ??
                                                                    index
                                                                }
                                                            >
                                                                <td>
                                                                    {job.jobId ? (
                                                                        <Link
                                                                            href={`/recruiter/jobs/${job.jobId}`}
                                                                        >
                                                                            {job.title ??
                                                                                t(
                                                                                    "noRate",
                                                                                )}
                                                                        </Link>
                                                                    ) : (
                                                                        job.title
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    {number(
                                                                        job.applications,
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    {number(
                                                                        job.hired,
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ),
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <p className="stats-empty">
                                            {t("empty")}
                                        </p>
                                    )}
                                </DataState>
                            </section>
                        </div>
                        <details className="stats-data-table">
                            <summary>{t("dataTable")}</summary>
                            <table>
                                <thead>
                                    <tr>
                                        <th>{t("date")}</th>
                                        <th>{t("value")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {points.map((point) => (
                                        <tr key={point.date}>
                                            <td>{point.date}</td>
                                            <td>{number(point.value)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </details>
                    </>
                )}
            </details>
            {activeCv && (
                <CandidateCvViewer
                    blob={cv.data}
                    loading={cv.isPending}
                    error={cv.error}
                    onClose={() => {
                        setActiveCv(null);
                        cv.reset();
                    }}
                    onRetry={() => cv.mutate(activeCv)}
                />
            )}
        </div>
    );
}
