"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { LockKeyhole, Mail, WifiOff } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { useSession } from "@/features/auth";
import { cn, formatDate, formatTime } from "@/lib/utils";
import { useConversations, useUnread } from "../hooks/use-chat";
import { partner } from "../presentation";
import type { Viewer } from "../types";
import { useChatConnection } from "./chat-connection";
import { ChatEmpty, ChatError, ChatLoading } from "./chat-states";
import { Thread } from "./thread";

function ConversationList({ viewer, selected }: { viewer: Viewer; selected: string | null }) {
    const query = useConversations(viewer.id);
    const count = useUnread(viewer.id);
    const [unreadOnly, setUnreadOnly] = useState(false);
    const rows = query.data?.pages.flatMap(page => page.items) ?? [];
    const visible = unreadOnly ? rows.filter(c => c.unreadCount) : rows;
    const recruiter = viewer.role === "recruiter";
    const today = formatDate(new Date().toISOString());

    return <aside aria-label="Danh sách hội thoại" className={cn("min-h-0 flex-col border-border bg-card md:flex md:w-[36%] md:max-w-96 md:min-w-70 md:border-r", selected ? "hidden" : "flex flex-1 md:flex-none")}>
        <div className="flex items-center justify-between gap-2 px-5 pt-4">
            <h1 className="text-xl font-semibold tracking-tight">Tin nhắn</h1>
            {recruiter && <Link href="/recruiter/inbox" className="flex min-h-10 items-center gap-1.5 text-xs font-medium text-primary hover:underline"><Mail size={16} />Hộp thư</Link>}
        </div>
        <div className="flex gap-6 border-b border-border px-5 pt-1">
            {[false, true].map(unread => <button key={String(unread)} aria-pressed={unreadOnly === unread}
                onClick={() => setUnreadOnly(unread)}
                className="flex h-11 items-center gap-2 border-b-2 border-transparent text-sm font-medium text-muted-foreground hover:text-primary aria-pressed:border-primary aria-pressed:text-primary">
                {unread ? "Chưa đọc" : "Tất cả"}
                {unread && !!count.data?.unreadConversations && <span className="rounded-full bg-secondary px-2 text-xs leading-5 text-primary">{count.data.unreadConversations}</span>}
            </button>)}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            {query.isPending && <ChatLoading />}
            {query.isError && !query.isFetchNextPageError && <ChatError label="Chưa tải được danh sách hội thoại." retry={() => void query.refetch()} />}
            {query.isSuccess && !visible.length && !query.hasNextPage && (unreadOnly ?
                <ChatEmpty title="Bạn đã đọc hết" hint="Các tin nhắn mới sẽ xuất hiện ở đây." /> :
                <ChatEmpty title="Chưa có hội thoại" hint={recruiter ? "Mở hồ sơ ứng tuyển và chọn Nhắn tin để bắt đầu." : "Khi nhà tuyển dụng liên hệ về hồ sơ của bạn, tin nhắn sẽ xuất hiện ở đây."} />)}
            {visible.map(c => {
                const person = partner(c, viewer);
                const date = formatDate(c.updatedAt);
                return <Link key={c.id} href={`/${viewer.role}/messages?id=${encodeURIComponent(c.id)}`}
                    prefetch={false} scroll={false} aria-current={selected === c.id ? "page" : undefined}
                    className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-background aria-[current=page]:bg-secondary">
                    <Avatar {...person} />
                    <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                            <strong className="truncate text-sm font-semibold">{person.name}</strong>
                            <time className="shrink-0 text-xs text-muted-foreground" dateTime={c.updatedAt}>{date === today ? formatTime(c.updatedAt) : date.slice(0, 5)}</time>
                        </div>
                        <div className="truncate text-xs text-primary">{c.contexts && c.contexts.length > 1 ? c.contexts.length + " đơn ứng tuyển" : c.snapshot.jobTitle}</div>
                        <div className="flex items-center gap-2 text-[13px]">
                            {c.status === "CLOSED" && <LockKeyhole className="size-3.5 shrink-0" aria-label="Đã đóng" />}
                            <span className={cn("flex-1 truncate", c.unreadCount ? "font-semibold" : "text-muted-foreground")}>
                                {c.lastMessage?.senderId === viewer.id && "Bạn: "}{c.lastMessage?.preview || "Chưa có tin nhắn"}
                            </span>
                            {!!c.unreadCount && <span aria-label={`${c.unreadCount} tin chưa đọc`} className="min-w-5 rounded-full bg-primary px-1 text-center text-xs leading-5 font-semibold text-white">{c.unreadCount}</span>}
                        </div>
                    </div>
                </Link>;
            })}
            {query.hasNextPage && <Button className="w-full" variant="ghost" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                {query.isFetchNextPageError ? "Thử tải thêm hội thoại" : "Xem thêm hội thoại"}
            </Button>}
        </div>
    </aside>;
}

export function ChatPage() {
    const { user, isPending } = useSession();
    const requested = useSearchParams().get("id");
    const id = requested && /^[\w-]{1,64}$/.test(requested) && !["stream", "unread-count"].includes(requested) ? requested : null;
    const connected = useChatConnection();
    if (isPending) return <ChatLoading />;
    if (!user || (user.role !== "recruiter" && user.role !== "candidate"))
        return <ChatError label="Chưa xác nhận được tài khoản." retry={() => location.reload()} />;
    const viewer = { id: user.id, role: user.role } satisfies Viewer;
    return <div className={cn("mx-auto flex min-h-80 max-w-7xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm",
        viewer.role === "candidate" ? "h-[calc(100dvh-6rem)] sm:h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-8rem)]" :
            "h-[calc(100dvh-var(--recruiter-header-height)-2*var(--recruiter-gutter))]")}>
        {connected === false && <div role="status" className="flex items-center justify-center gap-2 bg-secondary px-4 py-2 text-xs text-primary">
            <WifiOff className="size-4 shrink-0" />Mất kết nối trực tiếp. Đang kết nối lại…
        </div>}
        <div className="flex min-h-0 flex-1">
            <ConversationList viewer={viewer} selected={id} />
            <section aria-label="Khung chat" className={cn("min-w-0 flex-1 flex-col bg-background/70 md:flex", id ? "flex" : "hidden")}>
                {id ? <Thread key={viewer.id + id} viewer={viewer} id={id} /> :
                    <ChatEmpty title="Chọn một hội thoại" hint="Xem lại tin nhắn và trao đổi về từng vị trí ứng tuyển." />}
            </section>
        </div>
    </div>;
}
