"use client";
import { useRef, useState, type FormEvent, type RefObject } from "react";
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
        <ModalContent title={rename ? messages.rename : messages.replace} description={rename ? messages.renameDescription : messages.replaceDescription} finalFocus={finalFocus}>
            <form noValidate className="space-y-4" onSubmit={event => void submit(event)} aria-busy={busy}>
                <p className="break-all text-sm text-muted-foreground">{messages.currentFile}: {cv.fileName}</p>
                {rename ? <div className="space-y-2">
                    <label htmlFor="cv-update-title" className="text-sm font-medium">{messages.titleLabel}</label>
                    <Input id="cv-update-title" value={title} maxLength={200} required disabled={busy} autoFocus
                        aria-invalid={!!validation} aria-describedby="cv-update-hint cv-update-validation"
                        onChange={event => { setTitle(event.target.value); setError(""); if (validation) validateTitle(event.target.value); }} onBlur={() => validateTitle(title)} />
                    <p id="cv-update-hint" className="text-xs text-muted-foreground">{messages.titleHint}</p>
                </div> : <div className="space-y-2">
                    <label htmlFor="cv-update-file" className="text-sm font-medium">{messages.replacementFile}</label>
                    <Input id="cv-update-file" type="file" accept={CV_FILE_ACCEPT} required disabled={busy} autoFocus
                        aria-invalid={!!validation} aria-describedby="cv-update-hint cv-update-validation" onChange={event => {
                            const next = event.target.files?.[0];
                            if (!next) return;
                            const parsed = cvUploadSchema.safeParse(next);
                            setFile(parsed.success ? next : undefined);
                            setValidation(parsed.success ? "" : parsed.error.issues[0].message);
                            setError("");
                            if (!parsed.success) event.target.value = "";
                        }} />
                    <p id="cv-update-hint" className="text-xs text-muted-foreground">{messages.fileHint}</p>
                    {file && <p className="break-all text-sm" role="status">{file.name}</p>}
                </div>}
                <div id="cv-update-validation">{validation && <p className="text-sm text-destructive" role="alert">{validation}</p>}</div>
                {error && <Alert variant="error" title={error} />}
                <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
                    <Button type="button" variant="outline" disabled={busy} onClick={() => { if (!submitting.current) onClose(); }}>{messages.cancel}</Button>
                    <Button type="submit" loading={busy}>{rename ? messages.save : messages.confirmReplace}</Button>
                </div>
            </form>
        </ModalContent>
    </Modal>;
}
