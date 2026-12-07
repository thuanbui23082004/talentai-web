import { ApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/generated/schema";
import { downloadEditorPdf } from "./cv-documents";
import { uploadCv } from "./cvs";

type EditorCv = Pick<components["schemas"]["CvDocumentSummary"], "id" | "version" | "title">;

/** Export the saved version, then persist it through the existing CV upload API. */
export async function publishEditorCv(document: EditorCv) {
    const pdf = await downloadEditorPdf(document.id, document.version);
    if (pdf.type.split(";")[0] !== "application/pdf" || await pdf.slice(0, 5).text() !== "%PDF-") {
        throw new ApiError("Không xuất được PDF. Vui lòng thử lại.", 502, "CV_PDF_UNAVAILABLE");
    }
    const title = Array.from(document.title)
        .filter(character => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127)
        .join("")
        .replace(/[<>:"/\\|?*]/g, "-")
        .trim()
        .replace(/\.pdf$/i, "")
        .trim()
        .slice(0, 120) || "CV";
    return uploadCv(new File([pdf], `${title}.pdf`, { type: "application/pdf" }));
}
