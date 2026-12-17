"use client";

import { Alert, Badge, Button, Modal, ModalContent } from "@/components/ui";
import { CvFilePreview, useCvPreviewUrl } from "@/components/shared/cv-file-preview";
import { LoadingState } from "@/components/shared/loading-state";
import { formatDate } from "@/lib/utils";
import { useCvDetail, useCvFile } from "../hooks/use-cvs";
import { Download } from "lucide-react";

export function CvDetailModal({ userId, id, onClose }: { userId: string; id: string; onClose: () => void }) {
    const query = useCvDetail(userId, id);
    const file = useCvFile(userId, id, query.isSuccess);
    const url = useCvPreviewUrl(file.data);
    const cv = query.data;
    const isPdf = file.data?.type === "application/pdf";

    return <Modal open onOpenChange={open => { if (!open) onClose(); }}>
        <ModalContent
            title="Chi tiết CV"
            className={`flex max-w-4xl flex-col p-3 sm:p-4 ${isPdf ? "h-[calc(100dvh-2rem)]" : ""}`}
            headerClassName="flex min-h-9 shrink-0 items-center justify-between gap-2 pr-11 [&>h2]:text-base"
            headerActions={cv && url && (
                <a href={url} download={cv.fileName} className="inline-flex h-9 items-center gap-2 rounded-lg bg-secondary px-3 text-sm font-medium text-primary hover:underline">
                    <Download className="size-4" aria-hidden="true" />Tải CV
                </a>
            )}
            bodyClassName="mt-2 flex min-h-0 flex-1 flex-col gap-2"
        >
            {query.isPending ? <LoadingState title="Đang tải chi tiết CV" /> : query.isError || !cv ? (
                <Alert variant="error" title="Không tải được chi tiết CV">
                    <Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button>
                </Alert>
            ) : <>
                <section aria-label="Thông tin CV" className="flex shrink-0 flex-col gap-1 rounded-lg bg-secondary/30 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h3 className="truncate text-sm font-semibold" title={cv.cvTitle || cv.fileName}>{cv.cvTitle || cv.fileName}</h3>
                            {cv.isDefault && <Badge className="shrink-0">Mặc định</Badge>}
                        </div>
                        {cv.cvTitle && cv.cvTitle !== cv.fileName && (
                            <p className="truncate text-xs text-muted-foreground" title={cv.fileName}>{cv.fileName}</p>
                        )}
                    </div>
                    <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:shrink-0">
                        <div><dt className="sr-only">Định dạng</dt><dd>{cv.contentType === "application/pdf" ? "PDF" : "DOCX"}</dd></div>
                        <div><dt className="sr-only">Dung lượng</dt><dd>{(cv.sizeBytes / 1024).toFixed(1)} KB</dd></div>
                        <div className="flex gap-1"><dt>Phiên bản</dt><dd>{cv.version}</dd></div>
                        <div className="flex gap-1"><dt>Tải lên</dt><dd>{formatDate(cv.createdAt)}</dd></div>
                    </dl>
                </section>
                {file.isPending ? <LoadingState title="Đang tải tệp CV" /> : file.isError ? (
                    <Alert variant="error" title="Không tải được tệp CV">
                        <Button variant="outline" onClick={() => void file.refetch()}>Thử lại</Button>
                    </Alert>
                ) : (
                    <div className={isPdf ? "min-h-40 flex-1" : undefined}>
                        <CvFilePreview blob={file.data} fileName={cv.fileName} url={url} showDownload={false} fitContainer={isPdf} />
                    </div>
                )}
            </>}
        </ModalContent>
    </Modal>;
}
