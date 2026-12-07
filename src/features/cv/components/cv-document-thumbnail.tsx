import { File, FilePenLine } from "lucide-react";
import { cvManagementMessages as messages } from "../messages";

export function CvDocumentThumbnail({ format }: { format: "PDF" | "DOCX" | "draft" }) {
    return <span aria-hidden="true" className="relative flex h-32 w-24 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-secondary to-secondary/30 text-primary ring-1 ring-primary/10">
        <span className="absolute inset-x-4 top-3 bottom-3 rotate-6 rounded-lg bg-primary/10" />
        <svg viewBox="0 0 88 112" fill="none" className="relative h-28 w-20">
            <path d="M14 4h44l22 22v74a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8V12a8 8 0 0 1 8-8Z" className="fill-card stroke-primary/30" strokeWidth="1.5" />
            <path d="M58 4v16a6 6 0 0 0 6 6h16" className="fill-secondary stroke-primary/30" strokeWidth="1.5" strokeLinejoin="round" />
            <rect x="16" y="18" width="28" height="25" rx="6" className="fill-primary" />
            <text x="30" y="34.5" textAnchor="middle" fontSize="12" fontWeight="700" className="fill-primary-foreground">CV</text>
            <path d="M51 34h16M51 41h11" className="stroke-primary/40" strokeWidth="3" strokeLinecap="round" />
            <path d="M17 55h30" className="stroke-primary" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M17 64h48M17 71h39" className="stroke-muted-foreground/30" strokeWidth="3" strokeLinecap="round" />
            <rect x="16" y="81" width="12" height="16" rx="3" className="fill-primary/15" />
            <path d="M35 83h30M35 90h23M35 97h28" className="stroke-muted-foreground/30" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <span className={`absolute -bottom-1 left-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white shadow-card ${format === "PDF" ? "bg-destructive" : format === "DOCX" ? "bg-info-foreground" : "bg-primary"}`}>
            {format === "draft" ? <FilePenLine className="size-3.5" /> : <File className="size-3.5" />}{format === "draft" ? messages.draftBadge : format}
        </span>
    </span>;
}
