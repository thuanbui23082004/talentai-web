import { z } from "zod";
import { createHash } from "node:crypto";
import { getServerEnv } from "@/lib/env";
import {
  contentSchema,
  createSchema,
  documentSchema,
  saveSchema,
  type CvAsset,
  type CvDocument,
} from "@/lib/cv-document/model";
import { cvTemplateCatalog, seedCvContent } from "@/mocks/fixtures/cv-editor";
import { readRequestIdentity } from "../auth/session";
import { hasValidCsrf, isTrustedOrigin } from "../auth/cookies";
import { apiError } from "../responses";

type StoredDocument = { ownerId: string; document: CvDocument };
type StoredAsset = { ownerId: string; asset: CvAsset; bytes: Uint8Array };
type EditorState = {
  documents: Map<string, StoredDocument>;
  assets: Map<string, StoredAsset>;
  requests: Map<string, { hash: string; id: string }>;
  sequence: number;
};
const globalState = globalThis as typeof globalThis & {
  cvEditorState?: EditorState;
};
const state = (globalState.cvEditorState ??= {
  documents: new Map(),
  assets: new Map(),
  requests: new Map(),
  sequence: 0,
});
const route =
  /^\/api\/bff\/(cv-templates|cv-documents)(?:\/([a-f0-9]{24}))?(?:\/(duplicate|assets\/avatar|export-pdf|media\/[^/]+))?$/;
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const missing = () =>
  apiError(404, "CV_DOCUMENT_NOT_FOUND", "Không tìm thấy CV.");
const conflict = (document: CvDocument, expectedVersion: number) =>
  reply(
    {
      error: {
        code: "CV_VERSION_CONFLICT",
        message: "CV đã thay đổi ở phiên khác.",
        details: {
          documentId: document.id,
          expectedVersion,
          currentVersion: document.version,
        },
      },
    },
    409,
  );
export function isCvEditorRequest(request: Request) {
  return route.test(new URL(request.url).pathname);
}

/** Only this server adapter knows mock/real. Local editor transactions never reach here. */
export async function handleCvEditorRequest(
  request: Request,
): Promise<Response> {
  const match = route.exec(new URL(request.url).pathname);
  if (!match) return missing();
  const [, resource, documentId, action] = match;
  const method = request.method;
  const allowed =
    resource === "cv-templates"
      ? ["GET"]
      : action?.startsWith("media/")
        ? ["GET"]
        : action
          ? ["POST"]
          : documentId
            ? ["GET", "PUT", "DELETE"]
            : ["GET", "POST"];
  if (!allowed.includes(method))
    return apiError(405, "BAD_REQUEST", "Thao tác không được hỗ trợ.");
  if (method !== "GET" && (!isTrustedOrigin(request) || !hasValidCsrf(request)))
    return apiError(403, "CSRF_TOKEN_INVALID", "Phiên thao tác không hợp lệ.");
  try {
    const identity = await readRequestIdentity(request);
    if (!identity)
      return apiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập.");
    if (identity.user.role !== "candidate")
      return apiError(403, "FORBIDDEN", "Chức năng dành cho ứng viên.");
    const env = getServerEnv();
    const real = env.CV_EDITOR_DATA_MODE === "real";
    if (real) {
      // Deliberately fail closed until the backend implements this exact contract.
      // Existing upload endpoints remain independent and fully operational.
      return apiError(
        503,
        "SERVICE_UNAVAILABLE",
        "CV editor đang chờ tích hợp backend. Vui lòng sử dụng môi trường mock để xem thử.",
      );
    }
    const scenario = request.headers.get("x-mock-scenario");
    if (scenario === "error")
      return apiError(503, "SERVICE_UNAVAILABLE", "Không thể tải CV.");
    if (scenario === "unauthorized")
      return apiError(401, "SESSION_EXPIRED", "Phiên đã hết hạn.");
    if (scenario === "slow")
      await new Promise((resolve) => setTimeout(resolve, 800));
    if (resource === "cv-templates")
      return reply(
        scenario === "empty"
          ? { ...cvTemplateCatalog, items: [] }
          : cvTemplateCatalog,
      );
    const stored = documentId ? state.documents.get(documentId) : undefined;
    if (documentId && (!stored || stored.ownerId !== identity.userId))
      return missing();
    const current = stored?.document;
    const withAssets = (document: CvDocument): CvDocument => ({
      ...document,
      assets: [...state.assets.values()]
        .filter(
          (entry) =>
            entry.ownerId === identity.userId &&
            document.content.content?.some(
              (node) => node.attrs?.avatarAssetId === entry.asset.id,
            ),
        )
        .map((entry) => ({
          ...entry.asset,
          url: `/api/bff/cv-documents/${document.id}/media/${entry.asset.id}`,
        })),
    });
    if (action?.startsWith("media/")) {
      const entry = state.assets.get(action.slice(6));
      if (!entry || entry.ownerId !== identity.userId) return missing();
      return new Response(Buffer.from(entry.bytes), {
        headers: {
          "Content-Type": entry.asset.mimeType,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (method === "GET" && !documentId) {
      const url = new URL(request.url);
      const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
      const pageSize = Math.min(
        100,
        Math.max(1, Number(url.searchParams.get("pageSize")) || 20),
      );
      const all =
        scenario === "empty"
          ? []
          : [...state.documents.values()]
              .filter((entry) => entry.ownerId === identity.userId)
              .map((entry) => entry.document)
              .sort(
                (left, right) =>
                  right.updatedAt.localeCompare(left.updatedAt) ||
                  right.id.localeCompare(left.id),
              );
      return reply({
        items: all
          .slice((page - 1) * pageSize, page * pageSize)
          .map((document) => ({
            id: document.id,
            source: "editor",
            title: document.title,
            templateId: document.content.attrs!.templateId,
            locale: document.content.attrs!.locale,
            version: document.version,
            createdAt: document.createdAt,
            updatedAt: document.updatedAt,
          })),
        meta: {
          page,
          pageSize,
          totalItems: all.length,
          totalPages: Math.ceil(all.length / pageSize),
        },
      });
    }
    if (method === "GET") return reply(withAssets(current!));
    if (action === "assets/avatar") {
      const form = await request.formData();
      const file = form.get("file");
      if (
        !(file instanceof File) ||
        !file.size ||
        file.size > 2 * 1024 * 1024 ||
        !["image/png", "image/jpeg", "image/webp"].includes(file.type)
      )
        return apiError(
          422,
          "CV_ASSET_INVALID",
          "Chọn ảnh PNG/JPEG/WebP tối đa 2 MB.",
        );
      const bytes = Buffer.from(await file.arrayBuffer());
      const signatureValid =
        bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
        (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
        (bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP");
      if (!signatureValid)
        return apiError(
          422,
          "CV_ASSET_INVALID",
          "Ảnh không có định dạng hợp lệ.",
        );
      const { default: sharp } = await import("sharp");
      const normalized = await sharp(bytes, { limitInputPixels: 16_000_000 })
        .rotate()
        .resize(512, 512, { fit: "cover", withoutEnlargement: true })
        .webp()
        .toBuffer({ resolveWithObject: true })
        .catch(() => null);
      if (!normalized)
        return apiError(
          422,
          "CV_ASSET_INVALID",
          "Không đọc được ảnh hoặc ảnh vượt giới hạn kích thước.",
        );
      const assetId = `avatar_${++state.sequence}`;
      const asset: CvAsset = {
        id: assetId,
        url: `/api/bff/cv-documents/${documentId}/media/${assetId}`,
        mimeType: "image/webp",
        width: normalized.info.width,
        height: normalized.info.height,
        sizeBytes: normalized.data.length,
      };
      state.assets.set(assetId, {
        ownerId: identity.userId,
        asset,
        bytes: normalized.data,
      });
      return reply(asset, 201);
    }
    let raw: unknown;
    if (method !== "DELETE") {
      const body = await request.text();
      if (Buffer.byteLength(body) > 1024 * 1024)
        return apiError(413, "PAYLOAD_TOO_LARGE", "CV vượt quá 1 MB.");
      raw = JSON.parse(body);
      // Bound depth before recursive schema parsing.
      const stack: { value: unknown; depth: number }[] = [
        { value: raw, depth: 0 },
      ];
      let count = 0;
      while (stack.length) {
        const entry = stack.pop()!;
        if (++count > 50_000 || entry.depth > 50)
          return apiError(422, "VALIDATION_FAILED", "Cấu trúc quá lớn.");
        if (entry.value && typeof entry.value === "object")
          for (const value of Object.values(entry.value))
            stack.push({ value, depth: entry.depth + 1 });
      }
    }
    const expectedVersion =
      method === "DELETE"
        ? Number(new URL(request.url).searchParams.get("expectedVersion"))
        : z
            .object({ expectedVersion: z.number().int().positive() })
            .safeParse(raw).data?.expectedVersion;
    if (
      current &&
      action !== "duplicate" &&
      (expectedVersion !== current.version || scenario === "conflict")
    )
      return conflict(current, expectedVersion ?? 0);
    if (method === "DELETE") {
      state.documents.delete(documentId!);
      return new Response(null, { status: 204 });
    }
    if (action === "export-pdf") {
      const { exportCvPdf } = await import("@/server/cv-pdf/export-cv-pdf");
      const exportAssets = withAssets(current!).assets.map((asset) => ({
        ...asset,
        url: `data:${asset.mimeType};base64,${Buffer.from(state.assets.get(asset.id)!.bytes).toString("base64")}`,
      }));
      return exportCvPdf({ ...current!, assets: exportAssets });
    }
    if (method === "PUT") {
      const input = saveSchema.parse(raw);
      if (
        input.content.attrs?.templateId !== current!.content.attrs?.templateId
      )
        return apiError(
          422,
          "CV_TEMPLATE_IMMUTABLE",
          "Không thể đổi mẫu của CV đã tạo.",
        );
      for (const header of input.content.content ?? [])
        if (
          header.attrs?.avatarAssetId &&
          state.assets.get(header.attrs.avatarAssetId)?.ownerId !==
            identity.userId
        )
          return apiError(422, "CV_ASSET_INVALID", "Ảnh không hợp lệ.");
      // No await between version check and mutation: mock mirrors atomic CAS.
      if (
        state.documents.get(documentId!)!.document.version !==
        input.expectedVersion
      )
        return conflict(
          state.documents.get(documentId!)!.document,
          input.expectedVersion,
        );
      const document = documentSchema.parse({
        ...current,
        title: input.title,
        content: input.content,
        version: current!.version + 1,
        updatedAt: new Date().toISOString(),
      });
      state.documents.set(documentId!, { ownerId: identity.userId, document });
      return reply(withAssets(document));
    }
    const duplicateSchema = z
      .object({
        expectedVersion: z.number().int().positive(),
        clientRequestId: z.uuid(),
        title: z.string().trim().min(1).max(150),
      })
      .strict();
    const input =
      action === "duplicate"
        ? duplicateSchema.parse(raw)
        : createSchema.parse(raw);
    const requestKey = `${identity.userId}:${input.clientRequestId}`;
    const hash = createHash("sha256")
      .update(JSON.stringify({ documentId, input }))
      .digest("hex");
    const previous = state.requests.get(requestKey);
    if (previous) {
      if (previous.hash !== hash)
        return apiError(
          409,
          "CV_REQUEST_KEY_REUSED",
          "Khóa tạo CV đã được sử dụng.",
        );
      const existing = state.documents.get(previous.id);
      return existing ? reply(withAssets(existing.document)) : missing();
    }
    if (action === "duplicate" && current!.version !== expectedVersion)
      return conflict(current!, expectedVersion ?? 0);
    const createdContent =
      "source" in input
        ? input.source.kind === "template"
          ? seedCvContent(input.source.templateId, input.source.locale)
          : contentSchema.parse(input.source.content)
        : structuredClone(current!.content);
    for (const header of createdContent.content ?? [])
      if (
        header.attrs?.avatarAssetId &&
        state.assets.get(header.attrs.avatarAssetId)?.ownerId !==
          identity.userId
      )
        return apiError(422, "CV_ASSET_INVALID", "Ảnh không hợp lệ.");
    const createdId = (++state.sequence).toString(16).padStart(24, "0");
    const now = new Date().toISOString();
    const document: CvDocument = {
      id: createdId,
      version: 1,
      schemaVersion: 1,
      title: input.title,
      content: createdContent,
      assets: [],
      createdAt: now,
      updatedAt: now,
    };
    state.documents.set(createdId, { ownerId: identity.userId, document });
    state.requests.set(requestKey, { hash, id: createdId });
    return reply(withAssets(document), 201);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return apiError(422, "VALIDATION_FAILED", "Dữ liệu CV không hợp lệ.");
    return apiError(
      503,
      "SERVICE_UNAVAILABLE",
      "Không thể thực hiện thao tác CV. Vui lòng thử lại.",
    );
  }
}
