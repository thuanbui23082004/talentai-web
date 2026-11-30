'use client';

import Link from 'next/link';
import { ArrowUpRight, Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';

export function AiMatchingUpgradeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    return <Modal open={open} onOpenChange={onOpenChange}>
        <ModalContent title="Nâng cấp gói để sử dụng bảng AI" description="Gói hiện tại của bạn chưa có quyền sử dụng AI Matching. Hãy chọn gói hỗ trợ tính năng này để xem điểm phù hợp và bảng xếp hạng ứng viên." footer={<>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Để sau</Button>
            <Link href="/recruiter/pricing" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Xem các gói dịch vụ<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </>}>
            <div className="rounded-xl border border-primary/15 bg-secondary/50 p-5">
                <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles size={22} aria-hidden="true" /></span>
                <p className="text-sm font-semibold">Sàng lọc thuận tiện hơn với gợi ý từ AI</p>
                <ul className="mt-3 space-y-3 text-sm text-muted-foreground">{['Xem mức độ phù hợp của hồ sơ với vị trí tuyển dụng', 'So sánh kỹ năng phù hợp và kỹ năng còn thiếu', 'Xem bảng xếp hạng để hỗ trợ đánh giá ứng viên'].map(label => <li key={label} className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />{label}</li>)}</ul>
                <p className="mt-4 border-t border-primary/10 pt-3 text-xs leading-relaxed text-muted-foreground">Bạn vẫn có thể xem hồ sơ, CV và quản lý ứng viên với gói hiện tại. AI chỉ hỗ trợ đánh giá; quyết định tuyển dụng thuộc về bạn.</p>
            </div>
        </ModalContent>
    </Modal>;
}
