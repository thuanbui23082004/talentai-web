import { z } from "zod";

export const candidateAvatarTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const candidateAvatarFileSchema = z.instanceof(File)
    .refine(file => file.size > 0, "Vui lòng chọn ảnh có nội dung.")
    .refine(file => file.size <= 5 * 1024 * 1024, "Ảnh đại diện tối đa 5 MB.")
    .refine(file => candidateAvatarTypes.some(type => type === file.type), "Vui lòng chọn ảnh JPG, PNG hoặc WebP.");
