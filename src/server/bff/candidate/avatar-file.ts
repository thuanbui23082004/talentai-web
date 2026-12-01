import { candidateAvatarFileSchema } from "@/lib/api/candidate-avatar";

export async function readCandidateAvatarFile(request: Request): Promise<File | undefined> {
    const form = await request.formData().catch(() => null);
    const result = candidateAvatarFileSchema.safeParse(form?.get("file"));
    if (!result.success) return;
    const file = result.data;
    const bytes = Buffer.from(await file.slice(0, 16).arrayBuffer());
    const valid = file.type === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : file.type === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    return valid ? file : undefined;
}
