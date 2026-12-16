import Link from "next/link";
import { Bell, BriefcaseBusiness, CalendarDays, ChevronRight, FileCheck2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { getNotificationLabel } from "../labels";
import type { Notification } from "../types";
import { candidateNotificationDestination, chatDestination, interviewDestination } from '../destination';

export function NotificationItem({ item, compact = false, selected = false, onOpen, onSelect, audience = "candidate" }: { item: Notification; compact?: boolean; selected?: boolean; onOpen?: () => void; onSelect?: () => void; audience?: "candidate" | "recruiter" }) {
    const Icon = item.type.startsWith("interview_") ? CalendarDays : item.type.startsWith("application_") ? FileCheck2 : item.type.startsWith("job_") ? BriefcaseBusiness : Bell;
    const className = `group flex w-full scroll-mt-24 items-start gap-3 rounded-xl p-4 text-left transition-colors hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "bg-secondary ring-1 ring-primary/30" : !item.isRead ? "bg-secondary/35" : "bg-card"}`;
    const content = <>
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${item.isRead ? "bg-muted text-muted-foreground" : "bg-secondary-hover text-primary"}`}><Icon className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2"><h3 className={`line-clamp-2 text-sm leading-5 [overflow-wrap:anywhere] ${item.isRead ? "font-medium" : "font-semibold"}`}>{item.title}</h3>{!item.isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">Chưa đọc</span></span>}</div>
            {item.body && <p className="notification-preview mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]">{item.body}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="font-medium text-primary">{getNotificationLabel(item.type, audience)}</span><span aria-hidden="true">·</span><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>{item.isRead && !compact && <span>· Đã đọc</span>}</div>
        </div>
        {!compact && <ChevronRight className="mt-1 hidden size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 sm:block" aria-hidden="true" />}
    </>;
    if (item.type === "chat_message" && !onSelect)
        return <Link href={chatDestination(item, audience)} onClick={onOpen} className={className}>{content}</Link>;
    if (audience === "recruiter" && item.type.startsWith("interview_"))
        return <Link href={interviewDestination(item, audience)} onClick={onOpen} className={className}>{content}</Link>;
    return audience === "recruiter" || onSelect
        ? <button id={`notification-${item.id}`} type="button" onClick={() => { onSelect?.(); onOpen?.(); }} aria-label={onSelect ? `Xem chi tiết thông báo: ${item.title}` : undefined} aria-expanded={onSelect ? selected : undefined} aria-controls={onSelect ? 'notification-detail' : undefined} className={className}>{content}</button>
        : <Link id={`notification-${item.id}`} href={candidateNotificationDestination(item)} onClick={onOpen} aria-current={selected ? "true" : undefined} className={className}>{content}</Link>;
}
