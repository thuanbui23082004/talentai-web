"use client";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { Check, FileText, FileUp, Info } from "lucide-react";
import { Alert, Button, Input, Modal, ModalContent } from "@/components/ui";
import { ApiError } from "@/lib/api/errors";
import { cvRenameSchema, CV_FILE_ACCEPT } from "@/lib/api/cv-schemas";
import { cvUploadSchema } from "../schemas/cv-upload";
import { cvManagementMessages as messages } from "../messages";
import type { UploadedCv } from "../types";

export type CvUpdateMode = "rename" | "replace";
export function UploadedCvUpdateModal({ cv, mode, busy, finalFocus, onClose, onRename, onReplace }: {
    cv: UploadedCv; mode: CvUpdateMode; busy: boolean;
    finalFocus: RefObject<HTMLButtonElement | null>;
    onClose: () => void; onRename: (title: string) => Promise<void>; onReplace: (file: File) => Promise<void>;
}) {
    const [title, setTitle] = useState(cv.cvTitle);
    const [file, setFile] = useState<File>();
    const [validation, setValidation] = useState("");
    const [error, setError] = useState("");
    const submitting = useRef(false);
    const rename = mode === "rename";
    function validateTitle(value: string) {
        const parsed = cvRenameSchema.safeParse({ title: value });
        setValidation(parsed.success ? "" : parsed.error.issues[0].message);
        return parsed;
    }
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy || submitting.current) return;
        const parsed = rename ? validateTitle(title) : undefined;
        if (parsed && !parsed.success) return;
        if (!rename && !file) { setValidation(messages.fileRequired); return; }
        submitting.current = true;
        setError("");
        try {
            if (parsed?.success) await onRename(parsed.data.title);
            else if (file) await onReplace(file);
        } catch (error) {
            setError(error instanceof ApiError && error.status < 500
                ? error.status === 422 && !rename ? messages.invalidFile : error.message
                : messages.updateFailed);
        } finally { submitting.current = false; }
    }
    return <Modal open onOpenChange={open => { if (!open && !busy && !submitting.current) onClose(); }}>
        <ModalContent title={rename ? messages.rename : messages.replace} description={rename ? messages.renameDescription : messages.replaceDescription}
            className="p-5 sm:p-7" bodyClassName="mt-5" finalFocus={finalFocus}>
            <form noValidate className="space-y-5" onSubmit={event => void submit(event)} aria-busy={busy}>
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground"><FileText className="size-5" aria-hidden="true" /></span>
                    <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{messages.currentFile}</p>
                        <p className="mt-1 text-sm font-medium [overflow-wrap:anywhere]">{cv.fileName}</p>
                    </div>
                </div>
                {rename ? <div className="flex flex-col gap-2">
                    <label htmlFor="cv-update-title" className="block text-sm font-medium leading-5">{messages.titleLabel}</label>
                    <Input id="cv-update-title" value={title} maxLength={200} required disabled={busy} autoFocus
                        aria-invalid={!!validation} aria-describedby="cv-update-hint cv-update-validation"
                        onChange={event => { setTitle(event.target.value); setError(""); if (validation) validateTitle(event.target.value); }} onBlur={() => validateTitle(title)} />
                    <p id="cv-update-hint" className="text-xs text-muted-foreground">{messages.titleHint}</p>
                </div> : <div className="flex flex-col gap-3">
                    <label htmlFor="cv-update-file" className="block text-sm font-medium leading-5">{messages.replacementFile}</label>
                    <div className={`relative rounded-xl border-2 border-dashed p-5 text-center transition-colors focus-within:ring-4 focus-within:ring-primary/15 ${validation ? "border-destructive bg-destructive-soft/30" : "border-primary/30 bg-secondary/25 hover:border-primary/60 hover:bg-secondary/50"} ${busy ? "opacity-60" : ""}`}>
                        <input id="cv-update-file" type="file" accept={CV_FILE_ACCEPT} required disabled={busy} autoFocus
                        className="absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-wait"
                        aria-invalid={!!validation} aria-describedby="cv-update-hint cv-update-validation" onChange={event => {
                            const next = event.target.files?.[0];
                            if (!next) return;
                            const parsed = cvUploadSchema.safeParse(next);
                            setFile(parsed.success ? next : undefined);
                            setValidation(parsed.success ? "" : parsed.error.issues[0].message);
                            setError("");
                            if (!parsed.success) event.target.value = "";
                        }} />
                        <div className="pointer-events-none flex flex-col items-center">
                            <span className="mb-3 flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
                                {file ? <Check className="size-6" aria-hidden="true" /> : <FileUp className="size-6" aria-hidden="true" />}
                            </span>
                            {file ? <>
                                <p className="text-xs font-medium text-primary">{messages.selectedReplacement}</p>
                                <p className="mt-1.5 max-w-full text-sm font-semibold [overflow-wrap:anywhere]" role="status">{file.name}</p>
                                <p className="mt-1 text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                            </> : <p className="text-sm font-semibold">{messages.chooseReplacement}</p>}
                            <p id="cv-update-hint" className="mt-2 text-xs text-muted-foreground">{messages.fileHint}</p>
                            {file && <span className="mt-3 text-xs font-semibold text-primary underline underline-offset-4">{messages.changeReplacement}</span>}
                        </div>
                    </div>
                </div>}
                <div id="cv-update-validation" className={validation ? "-mt-2" : "hidden"}>{validation && <p className="text-sm text-destructive" role="alert">{validation}</p>}</div>
                {error && <Alert variant="error" title={error} />}
                {!rename && <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{messages.replaceBackupHint}</p>}
                <div className="flex justify-end gap-3 border-t border-border pt-5">
                    <Button type="button" variant="outline" className="min-w-20" disabled={busy} onClick={() => { if (!submitting.current) onClose(); }}>{messages.cancel}</Button>
                    <Button type="submit" className="flex-1 sm:flex-none" loading={busy}>{rename ? messages.save : messages.confirmReplace}</Button>
                </div>
            </form>
        </ModalContent>
    </Modal>;
}
