"use client";
import { PageDescription } from "@/components/shared/page-heading";

import { CandidatePageTitle } from "@/components/layout/candidate/candidate-page-title";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from 'next/navigation';
import { CheckCheck, X } from "lucide-react";
import { Button, Modal, ModalContent, Pagination, useToast } from "@/components/ui";
import { Tooltip } from '@/components/ui/tooltip';
import { LoadingState } from '@/components/shared/loading-state';
import { FeedbackState } from '@/components/shared/feedback-state';
import { useSession } from '@/features/auth';
import {
    useNotificationActions,
    useNotifications,
    useUnreadCount,
} from "../hooks/use-notifications";
import { NotificationList } from "./notification-list";
import { NotificationDetail } from './notification-detail';
import type { Notification } from '../types';
import './notifications-page.css';

const subscribeViewport = (callback: () => void) => { window.addEventListener('resize', callback); return () => window.removeEventListener('resize', callback); };
const compactViewport = () => window.innerWidth <= 900;

export function NotificationsPage({ selectedId }: { selectedId?: string }) {
    const params = useSearchParams(); const pathname = usePathname();
    const { user } = useSession();
    const compact = useSyncExternalStore(subscribeViewport, compactViewport, () => false);
    const currentId = params.get('notification') || undefined;
    // Keep the opened content when marking it read removes it from Unread.
    const [selection, setSelection] = useState<{ owner?: string; id?: string; item?: Notification }>({ owner: user?.id, id: selectedId });
    const lastSelected = useRef(selectedId);
    const listRef = useRef<HTMLElement>(null);
    const detailRef = useRef<HTMLElement>(null);
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [page, setPage] = useState(1);
    const filters = {
        page,
        pageSize: 10,
        ...(unreadOnly ? { isRead: false } : {}),
    };
    const query = useNotifications(filters);
    const lastPage = Math.max(1, query.data?.meta.totalPages ?? page);
    if (page > lastPage) setPage(lastPage);
    const count = useUnreadCount();
    const { readAll } = useNotificationActions();
    const { toast } = useToast();
    const selected = query.data?.items.find(item => item.id === currentId) ?? (selection.owner === user?.id && selection.id === currentId ? selection.item : undefined);
    function select(item: Notification) {
        lastSelected.current = item.id;
        setSelection({ owner: user?.id, id: item.id, item });
        const next = new URLSearchParams(window.location.search); next.set('notification', item.id);
        window.history.replaceState(null, '', `${pathname}?${next}#notification-${item.id}`);
    }
    function closeDetail() {
        setSelection({});
        const next = new URLSearchParams(window.location.search); next.delete('notification');
        window.history.replaceState(null, '', `${pathname}${next.size ? '?' + next : ''}`);
        if (!compact) requestAnimationFrame(() => (document.getElementById(`notification-${lastSelected.current}`) ?? listRef.current)?.focus());
    }
    useEffect(() => { if (currentId && !compact) detailRef.current?.focus({ preventScroll: true }); }, [currentId, compact]);
    const detail = query.isPending ? <LoadingState title="Đang tải thông báo…" /> : query.isError ? <FeedbackState kind="error" variant="compact" title="Không thể tải thông báo" action={<Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button>} /> : selected ? <NotificationDetail item={selected} /> : <p className="notification-detail-missing">Thông báo không có trong trang hiện tại. Hãy chọn thông báo trong danh sách hoặc chuyển trang để xem nội dung.</p>;
    return (
        <div className="candidate-page space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div>
                        <CandidatePageTitle>Thông báo</CandidatePageTitle>
                        <PageDescription className="mt-1 text-sm text-muted-foreground">
                            Theo dõi những cập nhật mới trên hành trình tìm
                            việc.
                        </PageDescription>
                    </div>
                </div>
                <Button
                    variant="outline"
                    disabled={!count.data || readAll.isPending}
                    loading={readAll.isPending}
                    onClick={() => readAll.mutate(undefined, { onSuccess: () => { setSelection(previous => previous.item ? { ...previous, item: { ...previous.item, isRead: true } } : previous); toast({ title: 'Đã đánh dấu tất cả thông báo là đã đọc.' }); }, onError: () => toast({ title: 'Chưa thể cập nhật thông báo. Vui lòng thử lại.', variant: 'error' }) })}
                >
                    <CheckCheck />
                    Đánh dấu tất cả đã đọc
                </Button>
            </div>
            <div className={`notifications-layout${currentId && !compact ? ' has-detail' : ''}`}>
            <section ref={listRef} tabIndex={-1}
                aria-label="Danh sách thông báo"
                className="notifications-list outline-none"
            >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
                    <div className="flex gap-2" aria-label="Lọc thông báo">
                        {[
                            { label: "Tất cả", unread: false },
                            { label: "Chưa đọc", unread: true },
                        ].map((filter) => (
                            <button
                                key={filter.label}
                                type="button"
                                aria-pressed={unreadOnly === filter.unread}
                                onClick={() => {
                                    setUnreadOnly(filter.unread);
                                    setPage(1);
                                }}
                                className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${unreadOnly === filter.unread ? "bg-primary text-white" : "bg-muted/60 text-muted-foreground hover:bg-secondary hover:text-primary"}`}
                            >
                                {filter.label}
                                {filter.unread && count.data !== undefined && (
                                    <span className="rounded-full bg-card/20 px-2 text-xs">
                                        {count.data}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                    <span className="text-xs text-muted-foreground">
                        {query.data
                            ? `${query.data.meta.totalItems} thông báo`
                            : "Cập nhật của bạn"}
                    </span>
                </div>
                <NotificationList filters={filters} selectedId={currentId} onSelect={select} onRead={item => setSelection(previous => previous.owner === user?.id && previous.id === item.id && previous.item ? { ...previous, item: { ...previous.item, isRead: item.isRead } } : previous)} />
                {!!query.data && query.data.meta.totalPages > 1 && (
                    <div className="border-t border-border p-4">
                        <Pagination
                            page={page}
                            totalPages={query.data.meta.totalPages}
                            onPageChange={setPage}
                        />
                    </div>
                )}
            </section>
            {currentId && !compact && <aside id="notification-detail" ref={detailRef} tabIndex={-1} className="notifications-detail" aria-label="Chi tiết thông báo" onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); closeDetail(); } }}><div className="notification-detail-heading"><h2>Chi tiết thông báo</h2><Tooltip content="Đóng chi tiết"><Button variant="ghost" size="icon" aria-label="Đóng chi tiết" onClick={closeDetail}><X size={18} /></Button></Tooltip></div><div className="notification-detail-scroll">{detail}</div></aside>}
            </div>
            <Modal open={!!currentId && compact} onOpenChange={open => { if (!open) closeDetail(); }}><ModalContent title="Chi tiết thông báo" className="notification-detail-dialog" bodyClassName="notification-detail-dialog-body" finalFocus={() => document.getElementById(`notification-${lastSelected.current}`) ?? listRef.current ?? false}><div id={compact ? 'notification-detail' : undefined}>{detail}</div></ModalContent></Modal>
        </div>
    );
}
