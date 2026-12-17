import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUpRight, BriefcaseBusiness, CheckCheck, LockKeyhole } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { useInterviewClock } from "@/features/interviews";
import { interviewCards, interviewEventLabel } from "../interviews";
import { InterviewCard } from "./interview-card";
import { cn, formatDate, formatTime } from "@/lib/utils";
import { useHistory, useThread } from "../hooks/use-chat";
import { lockedReason, partner } from "../presentation";
import { sendMessage } from "../services/chat";
import type { Viewer } from "../types";
import { ChatEmpty, ChatError, ChatLoading } from "./chat-states";
import { Composer } from "./composer";

export function Thread({ viewer, id }: { viewer: Viewer; id: string }) {
    const { detail, messages, read } = useThread(viewer.id, id);
    const c = detail.data;
    const recent = messages.data;
    const before = recent?.hasMore ? recent.nextCursor : undefined;
    const older = useHistory(viewer.id, id, before);
    const history = older.data?.pages.flatMap(page => page.items).reverse() ?? [];
    const items = history.concat(recent?.items ?? []);
    const cards = interviewCards(items);
    const now = useInterviewClock();
    const last = items.at(-1);
    const viewport = useRef<HTMLDivElement>(null);
    const previousHeight = useRef(0);
    const [atBottom, setAtBottom] = useState(true);
    const requested = useSearchParams().get("applicationId");
    const [application, setApplication] = useState(requested);
    const [visible, setVisible] = useState(true);
    const { mutate, isPending, isError } = read;

    useEffect(() => {
        const update = () => setVisible(!document.hidden);
        document.addEventListener("visibilitychange", update);
        update();
        return () => document.removeEventListener("visibilitychange", update);
    }, []);

    const followLatest = useEffectEvent(() => {
        const node = viewport.current;
        if (node && (atBottom || last?.senderId === viewer.id)) node.scrollTop = node.scrollHeight;
    });
    useLayoutEffect(() => { followLatest(); }, [last?.id, c?.id]);

    // Keep the newest card visible when the keyboard or a rotation resizes the chat.
    const ready = !!c && !!recent;
    useEffect(() => {
        const node = viewport.current;
        if (!node || !ready || !atBottom) return;
        const observer = new ResizeObserver(() => { node.scrollTop = node.scrollHeight; });
        observer.observe(node);
        return () => observer.disconnect();
    }, [ready, atBottom]);

    useLayoutEffect(() => {
        const node = viewport.current;
        if (!node) return;
        if (previousHeight.current) {
            node.scrollTop += node.scrollHeight - previousHeight.current;
            previousHeight.current = 0;
        }
    }, [history.length]);

    useEffect(() => {
        if (visible && !document.hidden && atBottom && c?.unreadCount && last?.id && last.id === c.lastMessage?.id &&
            !isPending && !isError) mutate(last.id);
    }, [visible, atBottom, c, last?.id, isPending, isError, mutate]);

    const back = <Link href={`/${viewer.role}/messages`} aria-label="Quay lại danh sách" scroll={false}
        className="grid size-11 shrink-0 place-items-center rounded-full text-primary hover:bg-secondary md:hidden"><ArrowLeft size={20} /></Link>;
    if (!c || !recent) return <>
        {back}
        {detail.isError || messages.isError ? <ChatError label="Chưa mở được hội thoại." retry={() => { void detail.refetch(); void messages.refetch(); }} /> : <ChatLoading />}
    </>;
    const person = partner(c, viewer);
    const locked = lockedReason(c, viewer);
    const recruiter = viewer.role === "recruiter";
    const selected = c.contexts?.find(job => job.applicationId === application) ?? c.contexts?.at(-1);
    const target = recruiter ? `/recruiter/candidates/${selected?.applicationId ?? c.applicationId}?from=job`
        : `/jobs/${selected?.jobId ?? c.jobId}`;
    const seen = c.partnerLastReadMessageId === last?.id;

    return <>
        <header className="flex shrink-0 items-center gap-2 border-b border-border bg-card px-2 py-3 sm:gap-3 sm:px-5">
            {back}
            <span className="relative inline-flex"><Avatar {...person} />
                {c.partnerOnline && <span aria-label="Đang trực tuyến" className="absolute right-0 bottom-0 size-3 rounded-full bg-success ring-2 ring-card" />}
            </span>
            <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold">{person.name}</h2>
                {c.contexts && c.contexts.length > 1 ?
                    <select aria-label="Chọn hồ sơ ứng tuyển" className="max-w-full bg-card text-sm text-primary"
                        value={selected?.applicationId} onChange={event => setApplication(event.target.value)}>
                        {c.contexts.map((job, index) => <option key={job.applicationId} value={job.applicationId}>
                            {index + 1}. {job.jobTitle || "Hồ sơ ứng tuyển"}
                        </option>)}
                    </select> : <Link href={target} className="flex items-center gap-1 text-[13px] text-primary hover:underline">
                    <BriefcaseBusiness className="size-3.5 shrink-0" /><span className="truncate">{selected?.jobTitle || c.snapshot.jobTitle}</span><ArrowUpRight className="size-3.5 shrink-0" />
                </Link>}
            </div>
            <Link href={target} className={cn("rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-secondary", !((c.contexts?.length ?? 0) > 1) && "hidden xl:block")}>{recruiter ? "Xem hồ sơ" : "Xem tin tuyển dụng"}</Link>
        </header>
        {(detail.isError || messages.isError) && <ChatError label="Chưa cập nhật được tin nhắn." retry={() => { void detail.refetch(); void messages.refetch(); }} />}
        <div className="relative min-h-0 flex-1">
            <div ref={viewport} role="log" aria-label="Lịch sử tin nhắn" className="h-full overflow-y-auto overscroll-contain px-3 py-4 [overflow-anchor:none] sm:px-6"
                onScroll={({ currentTarget: el }) => setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 24)}>
                {before && (!older.data || older.hasNextPage) && <div className="mb-3 text-center">
                    <Button variant="outline" size="sm" loading={older.isFetching}
                        onClick={() => {
                            previousHeight.current = viewport.current?.scrollHeight ?? 0;
                            void older.fetchNextPage().then(result => { if (result.isError) previousHeight.current = 0; });
                        }}>{older.isError ? "Thử tải lại tin cũ" : "Tải tin cũ hơn"}</Button>
                </div>}
                {!items.length && <ChatEmpty title="Chưa có tin nhắn" hint="Nội dung trao đổi sẽ hiển thị tại đây." />}
                {items.map((message, index) => {
                    const own = message.senderId === viewer.id ||
                        (recruiter && message.type === "text" && message.senderId !== c.candidateId);
                    const source = message.context;
                    const date = formatDate(message.createdAt);
                    const newDay = !index || date !== formatDate(items[index - 1].createdAt);
                    const system = message.type === "system";
                    const card = system && message.interview && cards.get(message.interview);
                    return <div key={message.id} className="mb-3">
                        {newDay && <div className="my-4 flex items-center justify-center gap-3 text-xs text-muted-foreground before:h-px before:w-12 before:bg-border after:h-px after:w-12 after:bg-border">{date}</div>}
                        {system ? <>
                            <div className="my-4 text-center text-xs text-muted-foreground [overflow-wrap:anywhere]">
                                {message.interview ? interviewEventLabel(message.interview) : message.content}
                            </div>
                            {card && <InterviewCard item={card} viewer={viewer} conversation={source ? {
                                ...c, applicationId: source.applicationId, jobId: source.jobId,
                                snapshot: { ...c.snapshot, jobTitle: source.jobTitle },
                            } : c} now={now} createdAt={message.createdAt} />}
                        </> :
                            <div className={cn("flex items-start gap-2", own && "justify-end")}>
                                {!own && <Avatar {...person} size="sm" className="hidden sm:inline-flex" />}
                                <div className="max-w-[87%] sm:max-w-[76%]">
                                    {source?.jobTitle && (c.contexts?.length ?? 0) > 1 &&
                                        <p className="mb-1 text-xs text-muted-foreground">{source.jobTitle}</p>}
                                    <div className={cn("rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]",
                                        own ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-tl-sm border border-border/60 bg-card text-foreground shadow-xs")}>{message.content}</div>
                                    {message.attachedJob && <Link prefetch={false} href={`/jobs/${message.attachedJob.jobId}`}
                                        className="mt-1 flex items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm text-primary hover:bg-secondary">
                                        <BriefcaseBusiness className="size-4 shrink-0" />
                                        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                            <span className="block text-xs text-muted-foreground">Tin tuyển dụng đính kèm</span>
                                            {message.attachedJob.title}
                                        </span>
                                        <ArrowUpRight className="size-4 shrink-0" />
                                    </Link>}
                                    <div className={cn("mt-1 flex items-center gap-1.5 px-1 text-xs text-muted-foreground", own && "justify-end")}>
                                        <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                                        {own && message.id === last?.id && (seen ? <><CheckCheck className="size-4 text-primary" />Đã xem</> : "Đã gửi")}
                                    </div>
                                </div>
                            </div>}
                    </div>;
                })}
            </div>
            {!atBottom && <Button className="absolute right-4 bottom-3 shadow-sm" size="sm" variant="outline"
                onClick={() => viewport.current?.scrollTo({ top: viewport.current.scrollHeight })}><ArrowDown />Tin mới nhất</Button>}
        </div>
        {read.isError && last && <ChatError label="Chưa đánh dấu đã đọc." retry={() => read.mutate(last.id)} />}
        <footer className="shrink-0 border-t border-border bg-card p-3 sm:p-4">
            {locked ? <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><LockKeyhole className="size-4 shrink-0" />{locked}</p> :
                <Composer user={viewer.id} send={async body => { await sendMessage(id, body); }}
                    hint={recruiter && c.status === "PENDING_REPLY" ? `Bạn còn có thể gửi ${c.pendingReplyRemaining} tin trước khi ứng viên trả lời.` : undefined} />}
        </footer>
    </>;
}
