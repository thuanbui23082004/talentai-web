"use client";

import { Download, ExternalLink } from "lucide-react";
import { Alert, Button, Modal, ModalContent, Skeleton } from "@/components/ui";
import { CvFilePreview, useCvPreviewUrl } from "@/components/shared/cv-file-preview";
import { LoadingState } from "@/components/shared/loading-state";
import {
    useJobApplicantCv,
    useJobApplicantResume,
} from "../../hooks/use-recruiter-applications";
import type { JobApplicant } from "../../types";

export function JobApplicantCvDialog({
    item,
    onClose,
}: {
    item: JobApplicant;
    onClose: () => void;
}) {
    const pdf =
        item.resumeContentType === "application/pdf" ||
        /\.pdf$/i.test(item.resumeFileName ?? "");
    const cv = useJobApplicantCv(item.id, pdf);
    const download = useJobApplicantResume(item.id, !pdf);
    const query = pdf ? cv : download;
    const previewUrl = useCvPreviewUrl(pdf ? cv.data : undefined);
    const fileName = item.resumeFileName || 'candidate-cv.pdf';
    const actionClass = 'inline-flex h-9 items-center gap-2 rounded-lg bg-secondary px-3 text-sm font-medium whitespace-nowrap text-primary hover:bg-secondary-hover';
    return (
        <Modal
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <ModalContent
                title="CV ứng viên"
                description={
                    item.resumeFileName || "Bản CV đã nộp cùng hồ sơ ứng tuyển"
                }
                className={`${pdf ? 'h-[90dvh]' : ''} flex max-w-4xl flex-col overflow-hidden p-4 sm:p-5`}
                headerClassName="flex min-h-9 min-w-0 items-center gap-3 pr-10 [&>h2]:shrink-0 [&>h2]:text-base [&>h2]:font-semibold [&>p]:mt-0 [&>p]:min-w-0 [&>p]:flex-1 [&>p]:truncate [&>p]:text-xs"
                bodyClassName="mt-3 min-h-0 flex-1"
                headerActions={previewUrl ? <a href={previewUrl} download={fileName} className={actionClass}><Download size={15} aria-hidden="true" />Tải CV</a> : download.data ? <a href={download.data.url} target="_blank" rel="noopener noreferrer" className={actionClass}><ExternalLink size={15} aria-hidden="true" />Mở tệp CV</a> : query.isPending ? <Skeleton className="h-9 w-24" /> : undefined}
            >
                {query.isPending ? (
                    <LoadingState title="Đang tải CV…" description="Vui lòng chờ trong khi tệp CV được tải." className={pdf ? 'h-full w-full rounded-lg' : 'w-full rounded-lg'} />
                ) : query.isError ? (
                    <Alert variant="error" title="Không thể tải CV">
                        <Button
                            variant="outline"
                            className="mt-3"
                            onClick={() => void query.refetch()}
                        >
                            Thử lại
                        </Button>
                    </Alert>
                ) : pdf && cv.data ? (
                    <CvFilePreview blob={cv.data} fileName={fileName} url={previewUrl} showDownload={false} fitContainer />
                ) : (
                    download.data && (
                        <>
                            <p className="text-sm leading-6 text-muted-foreground">
                                Mở hoặc tải tệp CV để xem bằng ứng dụng đọc tài
                                liệu. Trình duyệt không hỗ trợ xem trực tiếp tệp
                                DOCX.
                            </p>
                        </>
                    )
                )}
            </ModalContent>
        </Modal>
    );
}
