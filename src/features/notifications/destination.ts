import type { Notification } from './types';

export function candidateNotificationDestination(item: Notification) {
    if (item.type.startsWith('interview_')) {
        const id = item.data?.interviewId;
        return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? `/candidate/interviews/${id}` : '/candidate/interviews';
    }
    return `/candidate/notifications?notification=${item.id}#notification-${item.id}`;
}
