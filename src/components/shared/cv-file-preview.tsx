"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { LoadingState } from "./loading-state";

export function useCvPreviewUrl(blob?: Blob) {
    const [preview, setPreview] = useState<{ blob: Blob; url: string }>();
    useEffect(() => {
        if (!blob) return;
        const objectUrl = URL.createObjectURL(blob);
        const frame = requestAnimationFrame(() => setPreview({ blob, url: objectUrl }));
        return () => { cancelAnimationFrame(frame); URL.revokeObjectURL(objectUrl); };
    }, [blob]);
    return preview?.blob === blob ? preview?.url ?? '' : '';
}

export function CvFilePreview({ blob, fileName, url: suppliedUrl, showDownload = true, fitContainer = false }: { blob: Blob; fileName: string; url?: string; showDownload?: boolean; fitContainer?: boolean }) {
    const objectUrl = useCvPreviewUrl(suppliedUrl === undefined ? blob : undefined);
    const url = suppliedUrl ?? objectUrl;
    if (!url) return <LoadingState title="Đang tải CV…" description="Đang chuẩn bị bản xem trước." className={fitContainer ? 'h-full w-full rounded-lg' : 'w-full rounded-lg'} />;
    return <div className={fitContainer ? 'flex h-full min-h-0 flex-col gap-3' : 'space-y-3'}>
        {showDownload && <a href={url} download={fileName} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-secondary px-4 text-sm font-medium text-primary hover:underline"><Download className="size-4" />Tải CV</a>}
        {blob.type === "application/pdf" ? <iframe src={url} title={`Xem CV ${fileName}`} className={`${fitContainer ? 'min-h-0 flex-1' : 'h-[60dvh] min-h-80'} w-full rounded-lg border border-border bg-secondary/20`} /> : <p className="text-xs text-muted-foreground">Tải tệp DOCX để xem bằng ứng dụng đọc tài liệu.</p>}
    </div>;
}
