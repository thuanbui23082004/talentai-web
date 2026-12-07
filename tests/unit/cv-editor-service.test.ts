import { afterEach, describe, expect, it, vi } from "vitest";
import document from "../../contracts/examples/cv-editor-document.json";
import { cvTemplateCatalog } from "@/mocks/fixtures/cv-editor";
import { handleCvEditorRequest } from "@/server/bff/candidate/cv-editor";
import { csrfTokenFor } from "@/server/bff/auth/cookies";
import { exportCvPdf } from "@/server/cv-pdf/export-cv-pdf";
import type { CvDocument } from "@/lib/cv-document/model";

vi.mock("@/server/cv-pdf/export-cv-pdf", () => ({
  exportCvPdf: vi.fn(async (document: CvDocument) => new Response("%PDF-test", { headers: { "Content-Type": "application/pdf", "X-CV-Version": String(document.version) } })),
}));
const base = "http://backend.test/api/v1";
function network(reply: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  vi.stubEnv("CV_EDITOR_DATA_MODE", "real");
  vi.stubEnv("BACKEND_API_URL", base);
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer editor-real-test");
    if (String(url).endsWith("/auth/me")) return Response.json({ success: true, data: { profile: {
      id: "00000000-0000-4000-8000-000000000001", email: "cv@example.test", displayName: "CV Test", status: "ACTIVE", roles: ["CANDIDATE"],
    } } });
    return reply(String(url), init);
  });
}
function request(path: string, method = "GET", body?: unknown, headers: Record<string, string> = {}) {
  return handleCvEditorRequest(new Request(`http://localhost/api/bff${path}`, { method,
    headers: { cookie: "access_token=editor-real-test", origin: "http://localhost", "x-csrf-token": csrfTokenFor({ access: "editor-real-test" }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
}
const wrapped = (data: unknown, status = 200) => Response.json({ success: true, data }, { status });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.mocked(exportCvPdf).mockClear(); });

describe("real CV editor adapter", () => {
  it("unwraps the catalog and forwards list pagination without changing FE data", async () => {
    const fetch = network(url => url.endsWith("/cv-templates") ? wrapped(cvTemplateCatalog) : wrapped({ items: [], meta: { page: 2, pageSize: 20, totalItems: 0, totalPages: 0 } }));
    expect(await (await request("/cv-templates")).json()).toEqual(cvTemplateCatalog);
    expect((await request("/cv-documents?page=2&pageSize=20")).status).toBe(200);
    expect(fetch.mock.calls.some(([url]) => String(url) === `${base}/cv-documents?page=2&pageSize=20`)).toBe(true);
  });
  it.each(["POST", "PUT"])("forwards %s exactly once and preserves content/design/layout", async method => {
    const body = method === "POST" ? { clientRequestId: crypto.randomUUID(), title: document.title, source: { kind: "content", schemaVersion: 1, content: document.content } }
      : { expectedVersion: document.version, title: document.title, schemaVersion: 1, content: document.content };
    let writes = 0;
    network((_url, init) => { writes++; expect(init?.method).toBe(method); expect(JSON.parse(String(init?.body))).toEqual(body); return wrapped(document, method === "POST" ? 201 : 200); });
    const response = await request(`/cv-documents${method === "PUT" ? `/${document.id}` : ""}`, method, body);
    expect(response.status).toBe(method === "POST" ? 201 : 200);
    expect((await response.json()).content).toEqual(document.content);
    expect(writes).toBe(1);
  });
  it("proxies assets through the owning document and never follows upstream asset URLs", async () => {
    const asset = { id: "avatar-test", url: "http://private.invalid/secret", mimeType: "image/png", width: 1, height: 1, sizeBytes: 8 };
    const fetch = network(url => url.endsWith("/media/avatar-test") ? new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "Content-Type": "image/png" } }) : wrapped({ ...document, assets: [asset] }));
    const response = await request(`/cv-documents/${document.id}`);
    expect((await response.json()).assets[0].url).toBe(`/api/bff/cv-documents/${document.id}/media/avatar-test`);
    const image = await request(`/cv-documents/${document.id}/media/avatar-test`);
    expect(image.status).toBe(200);
    expect(image.headers.get("cache-control")).toContain("no-store");
    expect(fetch.mock.calls.every(([url]) => String(url).startsWith(base))).toBe(true);
  });
  it("preserves duplicate replay status and DELETE version query", async () => {
    network((url, init) => {
      if (init?.method === "DELETE") { expect(url).toBe(`${base}/cv-documents/${document.id}?expectedVersion=7`); return new Response(null, { status: 204 }); }
      expect(JSON.parse(String(init?.body)).expectedVersion).toBe(7);
      return wrapped(document, 200);
    });
    expect((await request(`/cv-documents/${document.id}/duplicate`, "POST", { expectedVersion: 7, clientRequestId: crypto.randomUUID(), title: "CV copy" })).status).toBe(200);
    expect((await request(`/cv-documents/${document.id}?expectedVersion=7`, "DELETE")).status).toBe(204);
  });
  it("keeps CAS details while removing private backend error text", async () => {
    const details = { documentId: document.id, expectedVersion: 1, currentVersion: 2 };
    let writes = 0;
    network(() => { writes++; return Response.json({ error: { code: "CV_VERSION_CONFLICT", message: "private Mongo connection", details } }, { status: 409 }); });
    const response = await request(`/cv-documents/${document.id}`, "PUT", { expectedVersion: 1, schemaVersion: 1, title: document.title, content: document.content });
    expect(response.status).toBe(409);
    const body = await response.json(); expect(body.error.details).toEqual(details);
    expect(JSON.stringify(body)).not.toContain("private Mongo"); expect(writes).toBe(1);
  });
  it("reports an invalid upstream document as unavailable, not a client validation error", async () => {
    network(() => wrapped({ ...document, content: { type: "script" } }));
    expect((await request(`/cv-documents/${document.id}`)).status).toBe(503);
  });
  it("rejects invalid pagination, payloads and CSRF before business API calls", async () => {
    let calls = 0; network(() => { calls++; return wrapped(document); });
    expect((await request("/cv-documents?page=0")).status).toBe(422);
    expect((await request("/cv-documents", "POST", { title: "missing source" })).status).toBe(422);
    expect((await request("/cv-documents", "POST", {}, { "x-csrf-token": "bad" })).status).toBe(403);
    expect(calls).toBe(0);
  });
  it("exports the saved snapshot using the existing renderer with authenticated inline assets", async () => {
    network(url => url.includes("/media/") ? new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "Content-Type": "image/png" } }) : wrapped({ ...document, assets: [{ id: "photo", url: "https://ignore.invalid", mimeType: "image/png", width: 1, height: 1, sizeBytes: 4 }] }));
    const response = await request(`/cv-documents/${document.id}/export-pdf`, "POST", { expectedVersion: document.version });
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(vi.mocked(exportCvPdf).mock.calls[0][0].assets[0].url).toBe("data:image/png;base64,iVBORw==");
  });
});
