import { candidateAvatarFileSchema } from "@/lib/api/candidate-avatar";
import { ApiError } from "@/lib/api/errors";

// Avatars render at small sizes; avoid sending the original multi-megabyte image.
export async function prepareCandidateAvatar(file: File): Promise<File> {
    candidateAvatarFileSchema.parse(file);
    if (typeof createImageBitmap !== "function") return file;
    const image = await createImageBitmap(file).catch(() => {
        throw new ApiError("Không thể đọc ảnh đã chọn.", 422, "VALIDATION_FAILED");
    });
    try {
        const scale = Math.min(1, 512 / Math.max(image.width, image.height));
        if (scale === 1 && file.size <= 200 * 1024) return file;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) return file;
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.85));
        if (!blob || blob.size >= file.size) return file;
        const extension = blob.type === "image/webp" ? "webp" : "png";
        return new File([blob], `avatar.${extension}`, { type: blob.type });
    } finally {
        image.close();
    }
}
