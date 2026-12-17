import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { formatDate, formatTime } from '@/lib/utils';
import { candidateNotificationDestination } from '../destination';
import { getNotificationLabel } from '../labels';
import type { Notification } from '../types';

export function NotificationDetail({ item }: { item: Notification }) {
    return <article className="notification-detail-content">
        <div className="notification-detail-meta"><span>{getNotificationLabel(item.type, 'candidate')}</span><span>{item.isRead ? 'Đã đọc' : 'Chưa đọc'}</span></div>
        <h3>{item.title}</h3>
        <time dateTime={item.createdAt}>{formatDate(item.createdAt)} · {formatTime(item.createdAt)}</time>
        <div className="notification-detail-body">{item.body || 'Thông báo này không có nội dung bổ sung.'}</div>
        {item.type === 'chat_message' && <Link className="notification-detail-action" href={candidateNotificationDestination(item)}>Xem tin nhắn<ArrowUpRight size={16} aria-hidden="true" /></Link>}
        {item.type.startsWith('interview_') && <Link className="notification-detail-action" href={candidateNotificationDestination(item)}>Xem lịch phỏng vấn<ArrowUpRight size={16} aria-hidden="true" /></Link>}
    </article>;
}
