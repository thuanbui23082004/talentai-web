import { z } from "zod";

const DEFAULT_GATEWAY_API_URL = "http://localhost:3000/api/v1";

const backendApiUrl = z.url().refine((value) => {
    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) &&
            !url.username && !url.password && !url.search && !url.hash;
    } catch {
        return false;
    }
}, "BACKEND_API_URL phải là URL HTTP(S) không có thông tin đăng nhập, query hoặc fragment");

const backendTimeoutMs = z.coerce.number().int().min(1000).max(60000);

export const envSchema = z.object({
    BACKEND_TIMEOUT_MS: backendTimeoutMs.optional(),
    DATA_MODE: z.enum(["mock", "real"]).default("mock"),
    APPLICATION_DATA_MODE: z.enum(["mock", "real"]).optional(),
    PROFILE_DATA_MODE: z.enum(["mock", "real"]).optional(),
    CV_EDITOR_DATA_MODE: z.enum(["mock", "real"]).default("mock"),
    COMPANY_DATA_MODE: z.enum(["mock", "real"]).optional(),
    JOB_DATA_MODE: z.enum(["mock", "real"]).optional(),
    MATCHING_DATA_MODE: z.enum(["mock", "real"]).optional(),
    BLOG_DATA_MODE: z.enum(["mock", "real"]).optional(),
    ADMIN_DATA_MODE: z.enum(["mock", "real"]).optional(),
    ADMIN_CATALOG_DATA_MODE: z.enum(["mock", "real"]).optional(),
    SUBSCRIPTION_DATA_MODE: z.enum(["mock", "real"]).optional(),
    BACKEND_API_URL: backendApiUrl.optional(),
}).superRefine((value, context) => {
    if ((value.DATA_MODE === "real" || value.SUBSCRIPTION_DATA_MODE === "real") && !value.BACKEND_API_URL) {
        context.addIssue({
            code: "custom",
            path: ["BACKEND_API_URL"],
            message: "Chế độ real yêu cầu BACKEND_API_URL",
        });
    }
});

// Auth and notifications use the gateway even while business data is mocked.
export function getGatewayApiUrl(backendUrl?: string) {
    return backendUrl ?? DEFAULT_GATEWAY_API_URL;
}

// Read only on the server, at request time.
export function getServerEnv() {
    const cvEditorDataMode = process.env.NODE_ENV === "production"
        ? "real"
        : process.env.CV_EDITOR_DATA_MODE || undefined;
    return envSchema.parse({
        BACKEND_TIMEOUT_MS: process.env.BACKEND_TIMEOUT_MS || undefined,
        DATA_MODE: process.env.DATA_MODE,
        APPLICATION_DATA_MODE: process.env.APPLICATION_DATA_MODE || undefined,
        PROFILE_DATA_MODE: process.env.PROFILE_DATA_MODE || undefined,
        CV_EDITOR_DATA_MODE: cvEditorDataMode,
        COMPANY_DATA_MODE: process.env.COMPANY_DATA_MODE || undefined,
        JOB_DATA_MODE: process.env.JOB_DATA_MODE || undefined,
        MATCHING_DATA_MODE: process.env.MATCHING_DATA_MODE || undefined,
        BLOG_DATA_MODE: process.env.BLOG_DATA_MODE || undefined,
        ADMIN_DATA_MODE: process.env.ADMIN_DATA_MODE || undefined,
        ADMIN_CATALOG_DATA_MODE: process.env.ADMIN_CATALOG_DATA_MODE || undefined,
        SUBSCRIPTION_DATA_MODE: process.env.SUBSCRIPTION_DATA_MODE || undefined,
        BACKEND_API_URL: process.env.BACKEND_API_URL || undefined,
    });
}

// Auth must work independently of DATA_MODE validation.
export function getAuthApiUrl() {
    return getGatewayApiUrl(backendApiUrl.optional().parse(process.env.BACKEND_API_URL || undefined));
}

// Optional per-request budget; existing adapter defaults remain when unset.
export function getBackendTimeoutMs(fallback = 8000) {
    return backendTimeoutMs.optional().parse(process.env.BACKEND_TIMEOUT_MS || undefined) ?? fallback;
}
