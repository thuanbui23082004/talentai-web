import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadEditorPdf } from "@/features/cv/services/cv-documents";
import { uploadCv } from "@/features/cv/services/cvs";
import { publishEditorCv } from "@/features/cv/services/publish-editor-cv";
import { ApiError } from "@/lib/api/errors";

vi.mock("@/features/cv/services/cv-documents", () => ({ downloadEditorPdf: vi.fn() }));
vi.mock("@/features/cv/services/cvs", () => ({ uploadCv: vi.fn() }));
afterEach(() => vi.resetAllMocks());

const draft = { id: "507f1f77bcf86cd799439011", version: 7, title: "CV Frontend" };

describe("publish an editor CV to the application CV library", () => {
    it("exports the chosen saved version and uploads the same PDF through the CV API", async () => {
        const pdf = new Blob(["%PDF-1.7\nreview"], { type: "application/pdf" });
        vi.mocked(downloadEditorPdf).mockResolvedValue(pdf);
        await publishEditorCv(draft);
        expect(downloadEditorPdf).toHaveBeenCalledWith(draft.id, 7);
        expect(uploadCv).toHaveBeenCalledTimes(1);
        const file = vi.mocked(uploadCv).mock.calls[0][0];
        expect(file.name).toBe("CV Frontend.pdf");
        expect(file.type).toBe("application/pdf");
        expect(await file.text()).toBe(await pdf.text());
    });

    it("does not upload or retry when the saved document version has changed", async () => {
        const conflict = new ApiError("Changed", 409, "CV_VERSION_CONFLICT");
        vi.mocked(downloadEditorPdf).mockRejectedValue(conflict);
        await expect(publishEditorCv(draft)).rejects.toBe(conflict);
        expect(downloadEditorPdf).toHaveBeenCalledTimes(1);
        expect(uploadCv).not.toHaveBeenCalled();
    });

    it.each([
        new Blob(["{}"], { type: "application/json" }),
        new Blob(["not a PDF"], { type: "application/pdf" }),
        new Blob([], { type: "application/pdf" }),
    ])("rejects an invalid export before uploading it", async pdf => {
        vi.mocked(downloadEditorPdf).mockResolvedValue(pdf);
        await expect(publishEditorCv(draft)).rejects.toMatchObject({ code: "CV_PDF_UNAVAILABLE" });
        expect(uploadCv).not.toHaveBeenCalled();
    });

    it("propagates an upload failure without retrying a write", async () => {
        vi.mocked(downloadEditorPdf).mockResolvedValue(new Blob(["%PDF-1.7"], { type: "application/pdf" }));
        const failure = new ApiError("Unavailable", 503, "SERVICE_UNAVAILABLE");
        vi.mocked(uploadCv).mockRejectedValue(failure);
        await expect(publishEditorCv(draft)).rejects.toBe(failure);
        expect(uploadCv).toHaveBeenCalledTimes(1);
    });

    it("sanitizes the PDF filename without changing its Vietnamese title", async () => {
        vi.mocked(downloadEditorPdf).mockResolvedValue(new Blob(["%PDF-1.7"], { type: "application/pdf" }));
        await publishEditorCv({ ...draft, title: " CV ứng viên/Frontend\n.pdf " });
        expect(vi.mocked(uploadCv).mock.calls[0][0].name).toBe("CV ứng viên-Frontend.pdf");
    });
});
