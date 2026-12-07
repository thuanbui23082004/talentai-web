import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { documentSchema, type CvDocument } from "@/lib/cv-document/model";
import { cvTemplateCatalog, createTemplateContent } from "@/mocks/fixtures/cv-editor";
import { documentBlocks } from "@/lib/cv-document/layout";

// Explicit opt-in: this test creates an isolated account and cleans up its CVs.
test.skip(process.env.CV_EDITOR_REAL_SMOKE !== "1", "Requires the live CV backend and MongoDB.");
function withoutIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutIds);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== "id").map(([key, item]) => [key, withoutIds(item)]));
  return value;
}

test("live CV API preserves all six templates, persistence, CAS, avatar, duplicate and PDF", async ({ page }, info) => {
  test.setTimeout(180_000);
  const registered = await page.request.post("/api/bff/auth/register", { data: {
    email: `cv-integration-${crypto.randomUUID()}@example.test`, password: `CV-${crypto.randomUUID()}-aA1!`,
    fullName: "CV API Integration Test", role: "candidate", acceptedPrivacyPolicy: true,
  } });
  expect(registered.status()).toBe(201);
  const { csrfToken } = await registered.json();
  const headers = { "X-CSRF-Token": csrfToken };
  const owned = new Map<string, number>();
  async function read(id: string) {
    const response = await page.request.get(`/api/bff/cv-documents/${id}`);
    expect(response.status()).toBe(200);
    const result = documentSchema.parse(await response.json());
    owned.set(id, result.version);
    return result;
  }
  try {
    const catalog = await page.request.get("/api/bff/cv-templates");
    expect(catalog.status()).toBe(200);
    expect(await catalog.json()).toEqual(cvTemplateCatalog);
    let first: CvDocument | undefined;
    for (const template of cvTemplateCatalog.items) {
      const input = { clientRequestId: crypto.randomUUID(), title: `Integration ${template.id}`, source: { kind: "template", templateId: template.id, locale: "vi" } };
      const response = await page.request.post("/api/bff/cv-documents", { headers, data: input });
      expect(response.status(), `Create ${template.id}`).toBe(201);
      const document = documentSchema.parse(await response.json());
      owned.set(document.id, document.version);
      expect(withoutIds(document.content)).toEqual(withoutIds(createTemplateContent(template.id, "vi")));
      expect((await read(document.id)).content).toEqual(document.content);
      const replay = await page.request.post("/api/bff/cv-documents", { headers, data: input });
      expect(replay.status()).toBe(200);
      expect((await replay.json()).id).toBe(document.id);
      first ??= document;
    }
    const original = first!;
    const content = structuredClone(original.content);
    content.attrs!.design!.accentColor = "#123456";
    const fullName = documentBlocks(content).find(node => node.type === "cvHeader")!.content!.find(node => node.attrs?.key === "fullName")!;
    fullName.content = [{ type: "paragraph", content: [{ type: "text", text: "CV Integration Saved", marks: [{ type: "bold" }] }] }];
    const saved = await page.request.put(`/api/bff/cv-documents/${original.id}`, { headers, data: {
      expectedVersion: original.version, schemaVersion: 1, title: "CV Integration Saved", content,
    } });
    expect(saved.status()).toBe(200);
    const current = await read(original.id);
    expect(current.content).toEqual(content);
    expect(current.version).toBe(original.version + 1);
    const stale = await page.request.put(`/api/bff/cv-documents/${original.id}`, { headers, data: {
      expectedVersion: original.version, schemaVersion: 1, title: "Must not overwrite", content: original.content,
    } });
    expect(stale.status()).toBe(409);
    expect((await stale.json()).error.code).toBe("CV_VERSION_CONFLICT");
    expect((await read(original.id)).content).toEqual(content);

    const png = await sharp({ create: { width: 32, height: 48, channels: 3, background: "#6525c5" } }).png().toBuffer();
    const upload = await page.request.post(`/api/bff/cv-documents/${original.id}/assets/avatar`, { headers, multipart: { file: { name: "integration.png", mimeType: "image/png", buffer: png } } });
    expect(upload.status()).toBe(201);
    const asset = await upload.json();
    expect(asset.url).toMatch(/^\/api\/bff\/cv-documents\//);
    expect((await page.request.get(asset.url)).status()).toBe(200);
    expect((await read(original.id)).version).toBe(current.version);
    documentBlocks(content).find(node => node.type === "cvAvatar")!.attrs!.avatarAssetId = asset.id;
    expect((await page.request.put(`/api/bff/cv-documents/${original.id}`, { headers, data: { expectedVersion: current.version, schemaVersion: 1, title: current.title, content } })).status()).toBe(200);
    const withPhoto = await read(original.id);
    const duplicate = await page.request.post(`/api/bff/cv-documents/${original.id}/duplicate`, { headers, data: { expectedVersion: withPhoto.version, clientRequestId: crypto.randomUUID(), title: "Integration copy" } });
    expect(duplicate.status()).toBe(201);
    const copy = documentSchema.parse(await duplicate.json());
    owned.set(copy.id, copy.version);
    expect(withoutIds(copy.content)).toEqual(withoutIds(withPhoto.content));
    expect((await page.request.get(copy.assets[0].url)).status()).toBe(200);
    const pdf = await page.request.post(`/api/bff/cv-documents/${original.id}/export-pdf`, { headers, data: { expectedVersion: withPhoto.version } });
    expect(pdf.status()).toBe(200);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.headers()["x-cv-version"]).toBe(String(withPhoto.version));

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/candidate/cv/editor/${original.id}`);
    await expect(page.locator(".tiptap")).toBeVisible();
    await expect(page.locator('.tiptap [data-key="fullName"]')).toHaveText("CV Integration Saved");
    await expect(page.locator(".tiptap img.cv-avatar")).toBeVisible();
    await expect.poll(() => page.locator(".tiptap img.cv-avatar").evaluate(image => {
      const photo = image as HTMLImageElement;
      return photo.complete && photo.naturalWidth > 0;
    })).toBe(true);
    await page.screenshot({ path: info.outputPath("cv-editor-real-desktop.png"), fullPage: true });
    await page.setViewportSize({ width: 375, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath("cv-editor-real-mobile.png"), fullPage: true });
    const list = await page.request.get("/api/bff/cv-documents?page=1&pageSize=20");
    expect((await list.json()).meta.totalItems).toBe(7);
    // A new context has no session even if the document/asset IDs are known.
    const anonymous = await page.context().browser()!.newContext();
    expect((await anonymous.request.get(`${new URL(page.url()).origin}/api/bff/cv-documents/${original.id}`)).status()).toBe(401);
    await anonymous.close();
  } finally {
    for (const [id, version] of owned) {
      const response = await page.request.delete(`/api/bff/cv-documents/${id}?expectedVersion=${version}`, { headers });
      expect([204, 404]).toContain(response.status());
    }
  }
});
