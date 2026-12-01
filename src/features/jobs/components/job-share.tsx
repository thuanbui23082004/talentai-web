"use client";

import { Copy, Share2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";

export function JobShare({ title }: { title: string }) {
    const { toast } = useToast();
    const share = async () => {
        try {
            if (navigator.share)
                await navigator.share({ title, url: window.location.href });
            else {
                await navigator.clipboard.writeText(window.location.href);
                toast({ title: 'Đã sao chép liên kết.' });
            }
        } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') return;
            toast({ title: 'Không thể chia sẻ liên kết. Vui lòng thử lại.', variant: 'error' });
        }
    };
    return (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
            <span className="font-semibold">Chia sẻ công việc:</span>
            <Button variant="outline" size="sm" onClick={share}>
                <Share2 className="size-4" />
                Chia sẻ
            </Button>
            <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                    try {
                        await navigator.clipboard.writeText(
                            window.location.href,
                        );
                        toast({ title: 'Đã sao chép liên kết.' });
                    } catch {
                        toast({ title: 'Không thể sao chép liên kết. Vui lòng thử lại.', variant: 'error' });
                    }
                }}
            >
                <Copy className="size-4" />
                Sao chép liên kết
            </Button>
        </div>
    );
}
