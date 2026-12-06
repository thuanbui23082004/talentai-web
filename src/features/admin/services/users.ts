import { z } from "zod";
import { settingsError, settingsRequest } from "@/features/account";
import { apiClient, ensureApiSession } from "@/lib/api";

export const adminDeleteUserRequestSchema = z
    .object({
        userId: z.uuid(),
        reason: z.string().trim().min(1),
    })
    .strict();

export function deleteAdminUser(userId: string, reason: string) {
    return settingsRequest(async () => {
        const request = adminDeleteUserRequestSchema.parse({ userId, reason });
        const csrfToken = await ensureApiSession();
        const result = await apiClient.DELETE("/admin/users/{userId}", {
            params: { path: { userId: request.userId } },
            body: { reason: request.reason },
            headers: { "X-CSRF-Token": csrfToken },
        });
        if (result.error)
            throw settingsError(result.error, result.response.status);
    });
}
