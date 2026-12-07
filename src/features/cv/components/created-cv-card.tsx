import Link from "next/link";
import type { MouseEvent } from "react";
import { CalendarDays, Copy, FilePlus2, Layers, Palette, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import type { components } from "@/lib/api/generated/schema";
import { cn, formatDate } from "@/lib/utils";
import { cvManagementMessages as messages } from "../messages";
import { CvDocumentThumbnail } from "./cv-document-thumbnail";

export function CreatedCvCard({ document, busy, publishing, onPublish, onRename, onDuplicate, onDelete }: {
    document: components["schemas"]["CvDocumentSummary"];
    busy: boolean;
    publishing: boolean;
    onPublish: () => void;
    onRename: () => void;
    onDuplicate: () => void;
    onDelete: () => void;
}) {
    const editorHref = `/candidate/cv/editor/${document.id}`;
    const preventBusyNavigation = (event: MouseEvent<HTMLAnchorElement>) => { if (busy) event.preventDefault(); };

    return <article aria-label={document.title} className="cv-application-card flex min-w-0 flex-col rounded-2xl border border-primary/25 p-4 shadow-card sm:p-5">
        <div className="relative flex flex-1 items-center gap-4">
            <Link href={editorHref} aria-label={`${messages.edit} ${document.title}`} aria-disabled={busy} tabIndex={busy ? -1 : undefined} onClick={preventBusyNavigation} className="shrink-0 rounded-xl transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                <CvDocumentThumbnail format="draft" />
            </Link>
            <div className="min-w-0 flex-1 py-1">
                <div className="flex items-start gap-1">
                    <h3 className="min-w-0 flex-1 text-base leading-6 font-bold [overflow-wrap:anywhere]">
                        <Link href={editorHref} aria-disabled={busy} tabIndex={busy ? -1 : undefined} onClick={preventBusyNavigation} className="rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{document.title}</Link>
                    </h3>
                    <Button variant="ghost" size="icon" className="-mt-2 -mr-2 text-primary" aria-label={`Đổi tên ${document.title}`} disabled={busy} onClick={onRename}><Pencil aria-hidden="true" /></Button>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{messages.draftLabel}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary/70 px-2 py-1.5"><Palette className="size-3.5 shrink-0 text-primary" aria-hidden="true" />{messages.template} {document.templateId.slice(-1)}</span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary/70 px-2 py-1.5"><Layers className="size-3.5 shrink-0 text-primary" aria-hidden="true" />{messages.version} {document.version}</span>
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-5 text-muted-foreground"><CalendarDays className="size-4 shrink-0" aria-hidden="true" /><span>{messages.updatedOn}:</span><time dateTime={document.updatedAt}>{formatDate(document.updatedAt)}</time></p>
            </div>
        </div>
        <Button className="cv-publish-button relative mt-5 h-12 w-full border-brand-bright/60 hover:brightness-105" loading={publishing} disabled={busy} onClick={onPublish}>
            <FilePlus2 aria-hidden="true" />{messages.addToApplications}
        </Button>
        <div className="relative mt-4 grid grid-cols-[1fr_auto_auto] gap-2 border-t border-primary/15 pt-4">
            <Link href={editorHref} aria-disabled={busy} tabIndex={busy ? -1 : undefined} onClick={preventBusyNavigation} className={cn(buttonVariants({ variant: "outline" }), "min-w-0 border-primary/25 bg-secondary/25 px-3 text-xs text-primary", busy && "cursor-not-allowed opacity-45")}><Pencil aria-hidden="true" />{messages.edit}</Link>
            <Button variant="secondary" size="icon" aria-label={`Nhân bản ${document.title}`} disabled={busy} onClick={onDuplicate}><Copy aria-hidden="true" /></Button>
            <Button variant="ghost" size="icon" className="bg-destructive-soft text-destructive hover:bg-destructive/15 hover:text-destructive" aria-label={`Xóa ${document.title}`} disabled={busy} onClick={onDelete}><Trash2 aria-hidden="true" /></Button>
        </div>
    </article>;
}
