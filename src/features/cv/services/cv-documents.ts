import { apiClient, ensureApiSession } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { documentSchema } from "@/lib/cv-document/model";
import type { components } from "@/lib/api/generated/schema";

export type CvCreateRequest = components["schemas"]["CvDocumentCreateRequest"];
export type CvSaveRequest = components["schemas"]["CvDocumentSaveRequest"];
const headers = async () => ({ "X-CSRF-Token": await ensureApiSession() });

export async function listEditorTemplates() {
  const result = await apiClient.GET("/cv-templates");
  if (result.error || !result.data)
    throw toApiError(result.response.status, result.error);
  return result.data;
}
export async function listEditorDocuments(page = 1) {
  const result = await apiClient.GET("/cv-documents", {
    params: { query: { page, pageSize: 20 } },
  });
  if (result.error || !result.data)
    throw toApiError(result.response.status, result.error);
  return result.data;
}
export async function openEditorDocument(id: string) {
  const result = await apiClient.GET("/cv-documents/{id}", {
    params: { path: { id } },
  });
  if (result.error) throw toApiError(result.response.status, result.error);
  return documentSchema.parse(result.data);
}
export async function createEditorDocument(body: CvCreateRequest) {
  const result = await apiClient.POST("/cv-documents", {
    body,
    headers: await headers(),
  });
  if (result.error) throw toApiError(result.response.status, result.error);
  return documentSchema.parse(result.data);
}
export async function saveEditorDocument(id: string, body: CvSaveRequest) {
  const result = await apiClient.PUT("/cv-documents/{id}", {
    params: { path: { id } },
    body,
    headers: await headers(),
  });
  if (result.error) throw toApiError(result.response.status, result.error);
  return documentSchema.parse(result.data);
}
export async function duplicateEditorDocument(
  id: string,
  expectedVersion: number,
  title: string,
  clientRequestId: string,
) {
  const result = await apiClient.POST("/cv-documents/{id}/duplicate", {
    params: { path: { id } },
    body: { expectedVersion, title, clientRequestId },
    headers: await headers(),
  });
  if (result.error) throw toApiError(result.response.status, result.error);
  return documentSchema.parse(result.data);
}
export async function deleteEditorDocument(
  id: string,
  expectedVersion: number,
) {
  const result = await apiClient.DELETE("/cv-documents/{id}", {
    params: { path: { id }, query: { expectedVersion } },
    headers: await headers(),
  });
  if (result.error) throw toApiError(result.response.status, result.error);
}
export async function uploadEditorAvatar(id: string, file: File) {
  const body = new FormData();
  body.set("file", file);
  const result = await apiClient.POST("/cv-documents/{id}/assets/avatar", {
    params: { path: { id } },
    body: { file: file.name },
    bodySerializer: () => body,
    headers: await headers(),
  });
  if (result.error || !result.data)
    throw toApiError(result.response.status, result.error);
  return result.data;
}
export async function downloadEditorPdf(id: string, expectedVersion: number) {
  const result = await apiClient.POST("/cv-documents/{id}/export-pdf", {
    params: { path: { id } },
    body: { expectedVersion },
    headers: await headers(),
    parseAs: "blob",
  });
  if (result.error || !result.data)
    throw toApiError(result.response.status, result.error);
  return result.data;
}
