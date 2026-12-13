'use client';

import { type ReactNode, type RefObject } from 'react';
import { DndContext, MouseSensor, TouchSensor, KeyboardSensor, MeasuringStrategy, pointerWithin, rectIntersection, useDroppable, useSensor, useSensors, type DragEndEvent, type KeyboardCoordinateGetter } from '@dnd-kit/core';
import { useToast } from '@/components/ui/toast';
import { canMoveInterview, proposeInterviewMove, sameInterviewTime, type InterviewMove } from '../schedule-move';
import type { RecruiterInterview } from '../types';

const calendarKeyboardCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
    const data = context.active?.data.current;
    const minuteHeight = typeof data?.minuteHeight === 'number' ? data.minuteHeight : 1;
    const width = context.over?.rect.width ?? 140;
    const steps: Record<string, { x: number; y: number }> = { ArrowUp: { x: 0, y: -15 * minuteHeight }, ArrowDown: { x: 0, y: 15 * minuteHeight }, ArrowLeft: { x: -width, y: 0 }, ArrowRight: { x: width, y: 0 } };
    const step = steps[event.code];
    if (!step) return;
    event.preventDefault();
    return { x: currentCoordinates.x + step.x, y: currentCoordinates.y + step.y };
};

export function ScheduleTimeDrag({ children, now, onMove, scrollRef }: { children: ReactNode; now: number; onMove?: (move: InterviewMove) => void; scrollRef: RefObject<HTMLDivElement | null> }) {
    const { toast } = useToast();
    const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: calendarKeyboardCoordinates }));
    function end(event: DragEndEvent) {
        const item = event.active.data.current?.item as RecruiterInterview | undefined;
        const target = event.over?.data.current;
        const translated = event.active.rect.current.translated;
        const top = translated?.top;
        if (!onMove || !item || !canMoveInterview(item, now) || !target || top === undefined || typeof target.day !== 'string' || typeof target.firstHour !== 'number' || typeof target.minuteHeight !== 'number') return;
        // A long column extends beyond its scroll viewport. Dropping on clipped
        // content or the sticky header must not create a hidden time proposal.
        const viewport = scrollRef.current?.getBoundingClientRect();
        const heading = scrollRef.current?.querySelector('.iw-time-heading')?.getBoundingClientRect();
        const initial = event.active.rect.current.initial;
        const origin = event.activatorEvent;
        const pointer = 'clientX' in origin ? origin as MouseEvent : 'changedTouches' in origin ? (origin as TouchEvent).changedTouches[0] : undefined;
        const x = translated!.left + (pointer && initial ? pointer.clientX - initial.left : translated!.width / 2);
        const y = top + (pointer && initial ? pointer.clientY - initial.top : 16);
        if (!viewport || x < viewport.left || x > viewport.right || y < Math.max(viewport.top, heading?.bottom ?? viewport.top) || y > viewport.bottom) return;
        const minutes = target.firstHour * 60 + (top - event.over!.rect.top - 2) / target.minuteHeight;
        const move = proposeInterviewMove(item, target.day, minutes);
        if (sameInterviewTime(move)) return;
        if (Date.parse(move.startTime) <= now) { toast({ title: 'Chọn thời gian phỏng vấn trong tương lai.', variant: 'error' }); return; }
        onMove(move);
    }
    return <DndContext sensors={sensors} collisionDetection={args => args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }} onDragEnd={end}
        accessibility={{ screenReaderInstructions: { draggable: 'Nhấn Space để bắt đầu đổi lịch. Dùng phím lên xuống để dịch 15 phút, trái phải để chuyển ngày. Nhấn Space để xem và xác nhận, Escape để hủy.' }, announcements: {
            onDragStart: () => 'Đang chọn thời gian mới. Lịch chỉ thay đổi sau khi xác nhận.',
            onDragOver: ({ over }) => over ? 'Đã chọn vùng ngày có thể thả lịch.' : 'Đang ở ngoài vùng lịch.',
            onDragEnd: () => 'Đã kết thúc kéo. Kiểm tra thời gian trong hộp xác nhận nếu có thay đổi.',
            onDragCancel: () => 'Đã hủy kéo. Lịch giữ nguyên.',
        } }}>
        {children}
    </DndContext>;
}

export function ScheduleTimeColumn({ day, firstHour, minuteHeight, paddingBottom, children, enabled }: { day: string; firstHour: number; minuteHeight: number; paddingBottom: number; children: ReactNode; enabled: boolean }) {
    const { setNodeRef, isOver } = useDroppable({ id: `interview-day:${day}`, data: { day, firstHour, minuteHeight }, disabled: !enabled });
    return <div ref={setNodeRef} className={`iw-time-column${isOver ? ' iw-time-drop-target' : ''}`} style={{ paddingBottom }} data-day={day}>{children}</div>;
}
