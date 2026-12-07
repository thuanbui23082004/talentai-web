import { z } from "zod";
import { getBackendTimeoutMs } from "@/lib/env";
import { assetSchema, createSchema, designSchema, documentSchema, saveSchema } from "@/lib/cv-document/model";
import type { components } from "@/lib/api/generated/schema";
import { apiError } from "../responses";

const envelope = z.object({ success: z.literal(true), data: z.unknown() });
const locale = z.enum(["vi", "en", "ja", "zh"]);
const documentId = z.string().regex(/^[a-f0-9]{24}$/);
const catalogSchema = z.object({ schemaVersion: z.literal(1), items: z.array(z.object({
  id: z.string().regex(/^modern-[1-6]$/), name: z.string(), previewAssetKey: z.string(),
  supportedLocales: z.array(locale), defaultDesign: designSchema,
})) });
const listSchema = z.object({ items: z.array(z.object({
  id: documentId, source: z.literal("editor"), title: z.string(), templateId: z.string(), locale,
  version: z.number().int().positive(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
})), meta: z.object({ page: z.number().int().positive(), pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }) });
const versionSchema = z.object({ expectedVersion: z.number().int().positive() }).strict();
const duplicateSchema = versionSchema.extend({ clientRequestId: z.uuid(), title: z.string().trim().min(1).max(150) });
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const unavailable = () => apiError(503, "SERVICE_UNAVAILABLE", "Không thể kết nối dịch vụ CV. Vui lòng thử lại.");

// Keep upstream messages private; the editor relies on these codes and CAS details.
async function upstreamError(response: Response) {
  const raw = await response.json().catch(() => null);
  const allowed = z.enum(["CV_DOCUMENT_NOT_FOUND", "CV_VERSION_CONFLICT", "CV_REQUEST_KEY_REUSED",
    "CV_TEMPLATE_IMMUTABLE", "CV_ASSET_INVALID", "VALIDATION_FAILED", "PAYLOAD_TOO_LARGE"]);
  const known = allowed.safeParse(raw?.error?.code);
  const status = response.status;
  const fallback: Record<number, components["schemas"]["ErrorCode"]> = {
    400: "VALIDATION_FAILED", 401: "SESSION_EXPIRED", 403: "FORBIDDEN", 404: "CV_DOCUMENT_NOT_FOUND",
    409: "CV_VERSION_CONFLICT", 413: "PAYLOAD_TOO_LARGE", 415: "CV_ASSET_INVALID", 422: "VALIDATION_FAILED", 429: "RATE_LIMITED",
  };
  if (!fallback[status]) return unavailable();
  const code = known.success ? known.data : fallback[status];
  const details = z.object({ documentId, expectedVersion: z.number().int().positive(), currentVersion: z.number().int().positive() }).safeParse(raw?.error?.details);
  return json({ error: { code, message: "Không thể thực hiện thao tác CV.",
    ...(status === 409 && details.success ? { details: details.data } : {}) } }, status === 400 || status === 415 ? 422 : status);
}

/** Called only after the common route has verified candidate session and CSRF. */
export async function handleRealCvEditor(request: Request, baseUrl: string, access: string,
  resource: string, id?: string, action?: string): Promise<Response> {
  const url = new URL(request.url);
  if ((resource === "cv-templates" && (id || action)) || (action && !id)) return apiError(404, "NOT_FOUND", "Không tìm thấy chức năng CV.");
  const prefix = resource === "cv-templates" ? "/cv-templates" : `/cv-documents${id ? `/${id}` : ""}`;
  let upstreamStarted = false;
  async function call(path: string, method = "GET", body?: BodyInit) {
    upstreamStarted = true;
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
          method, headers: { Authorization: `Bearer ${access}`, Accept: "application/json",
            ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}) },
          body, cache: "no-store", redirect: "error",
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(getBackendTimeoutMs(15000))]),
        });
        if (method !== "GET" || response.status < 500 || attempt >= 2) return response;
        await response.body?.cancel();
      } catch (error) {
        if (method !== "GET" || attempt >= 2 || request.signal.aborted) throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  async function media(assetId: string) {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(assetId)) return apiError(404, "CV_DOCUMENT_NOT_FOUND", "Không tìm thấy ảnh CV.");
    const response = await call(`${prefix}/media/${assetId}`);
    if (!response.ok) return upstreamError(response);
    const type = response.headers.get("content-type")?.split(";")[0];
    if (!type || !["image/png", "image/jpeg", "image/webp"].includes(type)) return unavailable();
    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 2 * 1024 * 1024) return unavailable();
    return new Response(bytes, { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  try {
    if (action?.startsWith("media/")) return await media(action.slice(6));
    let body: string | FormData | undefined;
    let query = "";
    if (request.method === "GET" && !id && resource === "cv-documents") {
      const values = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20) }).strict().parse(Object.fromEntries(url.searchParams));
      query = `?page=${values.page}&pageSize=${values.pageSize}`;
    } else if (request.method === "DELETE") {
      const values = z.object({ expectedVersion: z.coerce.number().int().positive() }).strict().parse(Object.fromEntries(url.searchParams));
      query = `?expectedVersion=${values.expectedVersion}`;
    } else if (action === "assets/avatar") {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || !file.size || file.size > 2 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) return apiError(422, "CV_ASSET_INVALID", "Chọn ảnh JPEG/PNG/WebP tối đa 2 MB.");
      const { default: sharp } = await import("sharp");
      const info = await sharp(await file.arrayBuffer(), { limitInputPixels: 16_000_000 }).metadata().catch(() => null);
      if (!info || !["jpeg", "png", "webp"].includes(info.format ?? "")) return apiError(422, "CV_ASSET_INVALID", "Ảnh không hợp lệ.");
      body = new FormData(); body.set("file", file);
    } else if (request.method !== "GET") {
      const text = await request.text();
      if (Buffer.byteLength(text) > 1024 * 1024) return apiError(413, "PAYLOAD_TOO_LARGE", "CV vượt quá 1 MB.");
      const schema = action === "duplicate" ? duplicateSchema : action === "export-pdf" ? versionSchema : id ? saveSchema : createSchema;
      body = JSON.stringify(schema.parse(JSON.parse(text)));
    }
    // PDF stays on the FE renderer: output and layout match the existing editor.
    if (action === "export-pdf") {
      const response = await call(prefix);
      if (!response.ok) return upstreamError(response);
      const document = documentSchema.parse(envelope.parse(await response.json()).data);
      const expected = versionSchema.parse(JSON.parse(body as string)).expectedVersion;
      if (document.version !== expected) return json({ error: { code: "CV_VERSION_CONFLICT", message: "CV đã thay đổi ở phiên khác.", details: { documentId: id, expectedVersion: expected, currentVersion: document.version } } }, 409);
      const assets = [];
      for (const asset of document.assets) {
        const image = await media(asset.id);
        if (!image.ok) return image;
        assets.push({ ...asset, url: `data:${image.headers.get("content-type")};base64,${Buffer.from(await image.arrayBuffer()).toString("base64")}` });
      }
      const { exportCvPdf } = await import("@/server/cv-pdf/export-cv-pdf");
      return exportCvPdf({ ...document, assets });
    }
    const response = await call(`${prefix}${action ? `/${action}` : ""}${query}`, request.method, body);
    if (!response.ok) return upstreamError(response);
    if (request.method === "DELETE") return response.status === 204 ? new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } }) : unavailable();
    const data = envelope.parse(await response.json()).data;
    if (resource === "cv-templates") return json(catalogSchema.parse(data));
    if (request.method === "GET" && !id) return json(listSchema.parse(data));
    if (action === "assets/avatar") {
      const asset = assetSchema.parse(data);
      return json({ ...asset, url: `/api/bff/cv-documents/${id}/media/${encodeURIComponent(asset.id)}` }, response.status);
    }
    const document = documentSchema.parse(data);
    if (id && !action && document.id !== id) return unavailable();
    return json({ ...document, assets: document.assets.map(asset => ({ ...asset, url: `/api/bff/cv-documents/${document.id}/media/${encodeURIComponent(asset.id)}` })) }, response.status);
  } catch (error) {
    if (!upstreamStarted && (error instanceof SyntaxError || error instanceof z.ZodError)) return apiError(422, "VALIDATION_FAILED", "Dữ liệu CV không hợp lệ.");
    return unavailable();
  }
}
