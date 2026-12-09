import { CalendarDays, Eye, File, FileUp, Layers, Pencil, Star, Trash2 } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { cn, formatDate } from "@/lib/utils";
import { cvManagementMessages as messages } from "../messages";
import type { UploadedCv } from "../types";
import { CvDocumentThumbnail } from "./cv-document-thumbnail";

export function UploadedCvCard({ cv, busy, refreshing, onView, onSetDefault, onDelete, onRename, onReplace }: {
    cv: UploadedCv;
    busy: boolean;
    refreshing: boolean;
    onView: () => void;
    onSetDefault: () => void;
    onDelete: () => void;
    onRename: () => void;
    onReplace: () => void;
}) {
    const isPdf = cv.contentType === "application/pdf";

    return <article aria-label={cv.fileName} data-default={cv.isDefault} className={cn("cv-application-card flex min-w-0 flex-col rounded-2xl border p-4 sm:p-5", cv.isDefault ? "cv-default-card border-primary/60 shadow-float ring-1 ring-primary/15" : "border-primary/25 shadow-card")}>
        <div className="relative flex flex-1 items-center gap-4">
            <button type="button" onClick={onView} aria-label={`Xem chi tiết ${cv.fileName}`} className="shrink-0 rounded-xl transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                <CvDocumentThumbnail format={isPdf ? "PDF" : "DOCX"} />
            </button>
            <div className="min-w-0 flex-1 py-1">
                <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 flex-1 text-base leading-6 font-bold [overflow-wrap:anywhere]">{cv.cvTitle || cv.fileName}</h3>
                    <Button variant="ghost" size="icon" className="-mt-2 shrink-0 text-primary" disabled={busy || refreshing} aria-label={`${messages.rename}: ${cv.cvTitle || cv.fileName}`} onClick={onRename}><Pencil aria-hidden="true" /></Button>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]">{cv.fileName}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {cv.isDefault && <Badge className="shrink-0 gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-white shadow-button"><Star className="fill-current" aria-hidden="true" />{messages.defaultCv}</Badge>}
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary/70 px-2 py-1.5"><File className="size-3.5 shrink-0 text-primary" aria-hidden="true" /><span className="sr-only">{messages.fileSize}: </span>{(cv.sizeBytes / 1024).toFixed(1)} KB</span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary/70 px-2 py-1.5"><Layers className="size-3.5 shrink-0 text-primary" aria-hidden="true" />{messages.version} {cv.version}</span>
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-5 text-muted-foreground"><CalendarDays className="size-4 shrink-0" aria-hidden="true" /><span>{messages.uploadedOn}:</span><time dateTime={cv.createdAt}>{formatDate(cv.createdAt)}</time></p>
            </div>
        </div>
        <Button variant="outline" className="relative mt-4 w-full border-primary/25 text-xs text-primary" disabled={busy || refreshing} onClick={onReplace}><FileUp aria-hidden="true" />{messages.replace}</Button>
        <div className="cv-application-actions relative mt-4 grid gap-2 border-t border-primary/15 pt-4">
            <Button variant="outline" className="min-w-0 border-primary/25 bg-secondary/25 px-3 text-xs text-primary" onClick={onView}><Eye aria-hidden="true" />{messages.details}</Button>
            <Button variant="secondary" className="cv-application-default min-w-0 px-3 text-xs disabled:opacity-70" disabled={busy || cv.isDefault || refreshing} onClick={onSetDefault}><Star aria-hidden="true" />{cv.isDefault ? messages.defaultCv : messages.setDefaultCv}</Button>
            <Button variant="ghost" size="icon" className="cv-application-delete bg-destructive-soft text-destructive hover:bg-destructive/15 hover:text-destructive" disabled={busy} aria-label={`Xóa ${cv.fileName}`} onClick={onDelete}><Trash2 aria-hidden="true" /></Button>
        </div>
    </article>;
}
