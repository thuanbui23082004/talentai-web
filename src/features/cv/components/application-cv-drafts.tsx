"use client";

import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, FilePlus2, FileText, PencilLine } from "lucide-react";
import { Alert, Button, Pagination, useToast } from "@/components/ui";
import { ApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/generated/schema";
import { formatDate } from "@/lib/utils";
import { usePublishEditorCv } from "../hooks/use-publish-editor-cv";
import { cvManagementMessages as messages } from "../messages";
import { cvKeys } from "../query-keys";
import { listEditorDocuments } from "../services/cv-documents";

type Summary = components["schemas"]["CvDocumentSummary"];

export function ApplicationCvDrafts({ userId, disabled, onPendingChange, onPublished }: {
    userId: string;
    disabled: boolean;
    onPendingChange: (pending: boolean) => void;
    onPublished: (cvId: string) => void;
}) {
    const headingId = useId();
    const [page, setPage] = useState(1);
    const documents = useQuery({
        queryKey: cvKeys.editorList(userId, page),
        queryFn: () => listEditorDocuments(page),
        retry: false,
    });
    const publish = usePublishEditorCv(userId);
    const inFlight = useRef(false);
    const [error, setError] = useState("");
    const [added, setAdded] = useState<string[]>([]);
    const { toast } = useToast();
    const busy = disabled || publish.isPending;

    async function addCv(document: Summary) {
        const key = `${document.id}:${document.version}`;
        if (disabled || inFlight.current || added.includes(key)) return;
        inFlight.current = true;
        onPendingChange(true);
        setError("");
        try {
            const cv = await publish.mutateAsync(document);
            setAdded(current => [...current, key]);
            onPublished(cv.id);
            toast({ title: messages.published, variant: "success" });
        } catch (error) {
            setError(error instanceof ApiError && error.code !== "SERVICE_UNAVAILABLE"
                ? error.message : messages.publishUnconfirmed);
        } finally {
            inFlight.current = false;
            onPendingChange(false);
        }
    }

    return <section aria-labelledby={headingId} aria-busy={publish.isPending} className="space-y-3 border-t border-border/60 pt-4">
        <div>
            <h3 id={headingId} className="flex items-center gap-2 text-sm font-semibold"><PencilLine className="size-4 text-primary" aria-hidden="true" />{messages.applicationDraftsTitle}</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{messages.applicationDraftsDescription}</p>
        </div>
        {documents.isPending ? <p role="status" className="rounded-xl bg-secondary/30 p-4 text-xs text-muted-foreground">{messages.loadingDrafts}</p>
            : documents.isError ? <Alert variant="error" title={messages.draftsLoadFailed}><Button variant="outline" disabled={busy} onClick={() => void documents.refetch()}>{messages.retry}</Button></Alert>
                : <>
                    {!documents.data.items.length && <p className="rounded-xl border border-dashed border-border p-4 text-xs leading-5 text-muted-foreground">{messages.applicationDraftsEmpty}</p>}
                    {documents.data.items.map(document => {
                        const isAdded = added.includes(`${document.id}:${document.version}`);
                        return <article key={document.id} aria-label={document.title} className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-secondary/15 p-3.5 sm:flex-row sm:items-center">
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><FileText className="size-5" aria-hidden="true" /></span>
                                <div className="min-w-0">
                                    <h4 className="text-[13px] font-semibold [overflow-wrap:anywhere]">{document.title}</h4>
                                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{messages.updatedOn} {formatDate(document.updatedAt)} · {messages.version} {document.version}</p>
                                </div>
                            </div>
                            <Button variant="secondary" className="min-h-11 px-3 text-xs" loading={publish.isPending && publish.variables.id === document.id} disabled={busy || isAdded} onClick={() => void addCv(document)}>
                                {isAdded ? <Check aria-hidden="true" /> : <FilePlus2 aria-hidden="true" />}{isAdded ? messages.addedToApplications : messages.addForApplication}
                            </Button>
                        </article>;
                    })}
                    {documents.data.meta.totalPages > 1 && <Pagination page={page} totalPages={documents.data.meta.totalPages} disabled={busy} onPageChange={page => { setPage(page); setError(""); }} />}
                </>}
        {publish.isPending && <p role="status" className="text-xs text-primary">{messages.publishing}</p>}
        {error && <Alert variant="error" title={messages.publishFailed}>{error}</Alert>}
    </section>;
}
