import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, MapPin, Users, Video } from "lucide-react";
import {
    InterviewActionDialog, interviewDuration, interviewStatusLabels, localDay, timeLabel, type InterviewAction,
} from "@/features/interviews";
import { INTERVIEW_TIMEZONE } from "@/lib/api/recruiter-interview-schemas";
import { cn, formatTime } from "@/lib/utils";
import type { Conversation, InterviewUpdate, Viewer } from "../types";

const dots = { pending: "bg-warning", accepted: "bg-success", declined: "bg-destructive", cancelled: "bg-destructive" };
const actionStyle = "flex min-h-11 flex-1 items-center justify-center px-1 font-semibold transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

type Props = { item: InterviewUpdate; viewer: Viewer; conversation: Conversation; now: number; createdAt: string };

export function InterviewCard({ item, viewer, conversation, now, createdAt }: Props) {
    const [action, setAction] = useState<InterviewAction>();
    const { startTime, endTime, timezone, status, mode, location, meetingUrl, round } = item;
    const day = localDay(startTime, timezone);
    const endDay = localDay(endTime, timezone);
    const weekday = new Date(day).getUTCDay();
    const days = (Date.parse(day) - Date.parse(localDay(new Date(now).toISOString(), timezone))) / 86400000;
    const started = Date.parse(startTime) <= now;
    const ended = Date.parse(endTime) <= now;
    const recruiter = viewer.role === "recruiter";
    const active = status === "pending" || status === "accepted";
    const writable = conversation.status !== "CLOSED" && !conversation.blockedByCandidate && !ended;
    const canEdit = writable && recruiter && !started && status !== "cancelled";
    const canRespond = writable && !recruiter && status === "pending" && item.invitationRevision > 0;
    const canReview = recruiter && ended && status === "accepted";
    const href = `/${viewer.role}/interviews/${item.interviewId}`;
    const jobHref = recruiter ? `/recruiter/jobs/${conversation.jobId}` : `/jobs/${conversation.jobId}`;
    const jobTitle = conversation.snapshot.jobTitle.trim();
    const countdown = started ? "Đang diễn ra" : days === 0 ? "Hôm nay" : `Còn ${days} ngày`;

    return <div className={cn("w-full max-w-[22rem]", recruiter && "ml-auto")}>
        <article aria-label="Lịch phỏng vấn" className="overflow-hidden rounded-2xl border border-border bg-card text-[13px] text-foreground shadow-sm">
            <Link href={jobHref} prefetch={false}
                className="flex items-start gap-2 border-b border-border px-3 py-2.5 font-semibold leading-5 text-primary hover:underline focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-4">
                <BriefcaseBusiness size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="sr-only">Vị trí ứng tuyển: </span>
                    {jobTitle && jobTitle !== "Vị trí tuyển dụng" ? jobTitle : `Tin tuyển dụng #${conversation.jobId.slice(-8)}`}
                </span>
                <ArrowUpRight size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
            </Link>
            <div className="flex">
                <div className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 bg-primary/[0.07] py-3 text-xs font-medium text-primary sm:w-[4.75rem]">
                    <span>{weekday ? `Thứ ${weekday + 1}` : "CN"}</span>
                    <strong className="text-[28px] leading-none font-bold tabular-nums">{day.slice(-2)}</strong>
                    <span>Thg {Number(day.slice(5, 7))}</span>
                    <span className="text-muted-foreground">{day.slice(0, 4)}</span>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 p-3 [overflow-wrap:anywhere] sm:p-4">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                        <strong className="text-base leading-5 font-bold tabular-nums">{timeLabel(startTime, timezone)} – {timeLabel(endTime, timezone)}
                            {endDay !== day && ` (+${(Date.parse(endDay) - Date.parse(day)) / 86400000} ngày)`}</strong>
                        <span className="text-xs text-muted-foreground">{interviewDuration(item)}</span>
                    </div>
                    {timezone !== INTERVIEW_TIMEZONE && <div className="text-xs text-muted-foreground">{timezone}</div>}
                    {round && <div className="font-medium">{round}</div>}
                    {mode === "online" ? <div className="flex items-center gap-1.5">
                        <Video size={15} className="shrink-0 text-muted-foreground" />
                        {active && !ended && meetingUrl ? <a href={meetingUrl} target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline">Trực tuyến <ArrowUpRight size={14} /></a> : "Trực tuyến"}
                    </div> : <>
                        <div className="flex items-center gap-1.5"><Users size={15} className="text-muted-foreground" />Trực tiếp</div>
                        {location && <div className="flex items-start gap-1.5"><MapPin size={15} className="mt-0.5 shrink-0 text-muted-foreground" />{location}</div>}
                    </>}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                            <span className={cn("size-2 rounded-full", dots[status])} />{interviewStatusLabels[status]}
                        </span>
                        {active && <span className="rounded-md bg-secondary px-1.5 py-0.5 text-muted-foreground">{ended ? "Đã kết thúc" : countdown}</span>}
                    </div>
                </div>
            </div>
            <div className="flex divide-x divide-border border-t border-border">
                <Link prefetch={false} className={actionStyle} href={href}>Xem lịch</Link>
                {canReview && <Link prefetch={false} className={cn(actionStyle, "text-primary")} href={href + "?tab=result"}>Đánh giá</Link>}
                {(canEdit || canRespond) && <>
                    <button type="button" className={cn(actionStyle, "text-primary")} onClick={() => setAction(recruiter ? "edit" : "accepted")}>
                        {recruiter ? "Đổi giờ" : "Xác nhận"}
                    </button>
                    <button type="button" className={cn(actionStyle, "text-destructive")} onClick={() => setAction(recruiter ? "cancel" : "declined")}>
                        {recruiter ? "Hủy lịch" : "Từ chối"}
                    </button>
                </>}
            </div>
        </article>
        <time dateTime={createdAt} className={cn("mt-1 block px-1 text-xs text-muted-foreground", recruiter && "text-right")}>{formatTime(createdAt)}</time>
        {action && <InterviewActionDialog action={action} applicationId={conversation.applicationId} interviewId={item.interviewId}
            invitationRevision={item.invitationRevision} version={item.version} close={() => setAction(undefined)} />}
    </div>;
}
