import Link from "next/link";
import { Bell, BriefcaseBusiness, CalendarDays, ChevronRight, FileCheck2, MessageSquareText } from "lucide-react";
import { formatDate, formatTime } from "@/lib/utils";
import { getNotificationLabel } from "../labels";
import { notificationContent } from "../notification-content";
import type { Notification } from "../types";
import { candidateNotificationDestination, chatDestination, interviewDestination, recruiterApplicationDestination } from '../destination';

export function NotificationItem({ item, compact = false, selected = false, onOpen, onSelect, audience = "candidate" }: { item: Notification; compact?: boolean; selected?: boolean; onOpen?: () => void; onSelect?: () => void; audience?: "candidate" | "recruiter" }) {
    const Icon = item.type.startsWith("interview_") ? CalendarDays : item.type.startsWith("application_") ? FileCheck2 : item.type.startsWith("job_") ? BriefcaseBusiness : Bell;
    const { body, note } = notificationContent(item);
    let preview = body;
    if (compact && item.type === "interview_response" && preview) {
        preview = preview.replace(/\s*Lý do:\s*$/iu, "").trim();
        const job = item.data?.job_title;
        if (typeof job === "string" && job && item.title.includes(job)) {
            preview = preview.replace(`Vị trí: ${job}`, "").trim();
        }
    }
    const className = `group flex w-full scroll-mt-24 items-start gap-3 ${compact ? "rounded-xl px-3 py-3" : "rounded-xl p-4"} text-left transition-colors hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "bg-secondary ring-1 ring-primary/30" : !item.isRead ? "bg-secondary/35" : "bg-card"}`;
    const content = <>
        <span className={`flex ${compact ? "size-9" : "size-10"} shrink-0 items-center justify-center rounded-xl ${item.isRead ? "bg-muted text-muted-foreground" : "bg-secondary-hover text-primary"}`}><Icon className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2"><h3 className={`line-clamp-2 text-sm leading-5 [overflow-wrap:anywhere] ${item.isRead ? "font-medium" : "font-semibold"}`}>{item.title}</h3>{!item.isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">Chưa đọc</span></span>}</div>
            {preview && <p className={`notification-preview line-clamp-2 text-xs text-muted-foreground [overflow-wrap:anywhere] ${compact ? "mt-1 leading-4" : "mt-1.5 leading-5"}`}>{preview}</p>}
            {note && <div className="mt-2 flex items-start gap-1.5 text-xs leading-5">
                <MessageSquareText aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <p className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">
                    <span className="font-medium text-primary">Nhà tuyển dụng: </span>{note}
                </p>
            </div>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{!compact && <><span className="font-medium text-primary">{getNotificationLabel(item.type, audience)}</span><span aria-hidden="true">·</span></>}<time dateTime={item.createdAt}>{compact && `${formatTime(item.createdAt)} · `}{formatDate(item.createdAt)}</time>{item.isRead && !compact && <span>· Đã đọc</span>}</div>
        </div>
        {!compact && <ChevronRight className="mt-1 hidden size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 sm:block" aria-hidden="true" />}
    </>;
    const applicationHref = audience === "recruiter" && recruiterApplicationDestination(item);
    if (applicationHref)
        return <Link href={applicationHref} onClick={onOpen} className={className}>{content}</Link>;
    if (item.type === "chat_message" && !onSelect)
        return <Link href={chatDestination(item, audience)} onClick={onOpen} className={className}>{content}</Link>;
    if (audience === "recruiter" && item.type.startsWith("interview_"))
        return <Link href={interviewDestination(item, audience)} onClick={onOpen} className={className}>{content}</Link>;
    return audience === "recruiter" || onSelect
        ? <button id={`notification-${item.id}`} type="button" onClick={() => { onSelect?.(); onOpen?.(); }} aria-label={onSelect ? `Xem chi tiết thông báo: ${item.title}` : undefined} aria-expanded={onSelect ? selected : undefined} aria-controls={onSelect ? 'notification-detail' : undefined} className={className}>{content}</button>
        : <Link id={`notification-${item.id}`} href={candidateNotificationDestination(item)} onClick={onOpen} aria-current={selected ? "true" : undefined} className={className}>{content}</Link>;
}
