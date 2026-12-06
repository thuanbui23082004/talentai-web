'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Home, RotateCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FeedbackPage } from '@/components/shared/feedback-page';

export function SessionRecovery({ returnTo, rateLimited, retryAfter }: { returnTo: string; rateLimited: boolean; retryAfter: number }) {
    const [remaining, setRemaining] = useState(retryAfter);
    const [retrying, setRetrying] = useState(false);
    useEffect(() => {
        const until = Date.now() + retryAfter * 1000;
        const timer = window.setInterval(() => setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 1000);
        return () => window.clearInterval(timer);
    }, [retryAfter]);

    return <FeedbackPage kind="empty" icon={<ShieldCheck />} title={rateLimited ? 'Vui lòng chờ một chút' : 'Kết nối đang tạm gián đoạn'} description={rateLimited ? 'Hệ thống đang nhận nhiều yêu cầu nên chưa thể kiểm tra phiên đăng nhập. Bạn có thể thử lại sau khi hết thời gian chờ; không cần đăng nhập lại.' : 'TalentAI chưa thể kiểm tra phiên đăng nhập lúc này. Hãy thử lại để tiếp tục trang bạn đang xem.'} action={<div className="flex flex-col items-center gap-4">
        <p className="text-sm text-muted-foreground">{remaining > 0 ? `Bạn có thể thử lại sau ${remaining} giây.` : 'Bạn có thể thử mở lại trang ngay bây giờ.'}</p>
        <div className="flex flex-wrap justify-center gap-3">
            <Button disabled={remaining > 0} loading={retrying} onClick={() => { setRetrying(true); window.location.assign(returnTo); }}><RotateCw aria-hidden="true" />Thử lại</Button>
            <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold hover:bg-secondary"><Home size={16} aria-hidden="true" />Về trang chủ</Link>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">Đường dẫn và bộ lọc của bạn được giữ nguyên. Trang này không tự gửi lại yêu cầu liên tục.</p>
    </div>} />;
}
