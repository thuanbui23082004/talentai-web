'use client';

import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSchedule } from '../hooks/use-schedule';
import { addDays, localDay } from '../scheduling';

export function ScheduleNextInterview({ day, select }: { day: string; select: (day: string) => void }) {
    const query = useSchedule({ from: addDays(day, 1) });
    const next = query.data?.filter(item => item.status === 'scheduled' && item.invitationStatus !== 'declined' && localDay(item.startTime) > day).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))[0];
    if (query.isError) return <Button variant="ghost" onClick={() => void query.refetch()}>Thử tải lịch tiếp theo</Button>;
    return next ? <Button variant="ghost" onClick={() => select(localDay(next.startTime))}>Đến lịch tiếp theo<ArrowRight size={16} aria-hidden="true" /></Button> : null;
}
