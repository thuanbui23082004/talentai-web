import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { formatDate, formatTime } from '@/lib/utils';
import { candidateNotificationDestination } from '../destination';
import { getNotificationLabel } from '../labels';
import { notificationContent } from '../notification-content';
import type { Notification } from '../types';

export function NotificationDetail({ item }: { item: Notification }) {
    const { body, note } = notificationContent(item);
    return <article className="notification-detail-content">
        <div className="notification-detail-meta"><span>{getNotificationLabel(item.type, 'candidate')}</span><span>{item.isRead ? 'Đã đọc' : 'Chưa đọc'}</span></div>
        <h3>{item.title}</h3>
        <time dateTime={item.createdAt}>{formatDate(item.createdAt)} · {formatTime(item.createdAt)}</time>
        {(body || !note) && <div className="notification-detail-body">{body || 'Thông báo này không có nội dung bổ sung.'}</div>}
        {note && <section className="mt-4 rounded-xl border border-border bg-secondary/35 p-4">
            <h4 className="text-sm font-semibold text-primary">Lời nhắn từ nhà tuyển dụng</h4>
            <p className="mt-2 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">{note}</p>
        </section>}
        {item.type === 'chat_message' && <Link className="notification-detail-action" href={candidateNotificationDestination(item)}>Xem tin nhắn<ArrowUpRight size={16} aria-hidden="true" /></Link>}
        {item.type.startsWith('interview_') && <Link className="notification-detail-action" href={candidateNotificationDestination(item)}>Xem lịch phỏng vấn<ArrowUpRight size={16} aria-hidden="true" /></Link>}
    </article>;
}
